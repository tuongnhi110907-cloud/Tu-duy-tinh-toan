import { useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  Calendar,
  ListTodo,
  SlidersHorizontal,
} from 'lucide-react';
import { DeadlineModal } from './components/DeadlineModal';
import { FeedbackModal } from './components/FeedbackModal';
import { SettingsTab } from './components/SettingsTab';
import { SummaryTab } from './components/SummaryTab';
import { TasksTab } from './components/TasksTab';
import { TodayTab } from './components/TodayTab';
import {
  AppState,
  FeedbackType,
  ScheduleResult,
  TabId,
  Task,
  Weekday,
  WeeklyEvent,
} from './types/taskris';
import {
  createInitialState,
  getCurrentTimeStr,
  getDateForWeekday,
  playGentleChime,
} from './utils/helpers';
import { extendTask, fetchSchedule, sendDeadlineEmail, submitFeedback } from './services/api';

const STORAGE_KEY = 'taskris_app_state_v2';

function loadInitialState(): AppState {
  const fallback = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...fallback,
      ...parsed,
      weeklyEvents: Array.isArray(parsed.weeklyEvents)
        ? parsed.weeklyEvents
        : fallback.weeklyEvents,
      oneOffEvents: Array.isArray(parsed.oneOffEvents)
        ? parsed.oneOffEvents
        : fallback.oneOffEvents,
      cancelledKeys: Array.isArray(parsed.cancelledKeys)
        ? parsed.cancelledKeys
        : fallback.cancelledKeys,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
    };
  } catch {
    return fallback;
  }
}

const TAB_TITLES: Record<TabId, string> = {
  today: 'Hôm nay',
  tasks: 'Công việc',
  summary: 'Tổng kết',
  settings: 'Thiết lập',
};

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [feedbackTaskId, setFeedbackTaskId] = useState<string | null>(null);

  const [realTime, setRealTime] = useState<string>(getCurrentTimeStr);
  const [todayWeekday, setTodayWeekday] = useState<Weekday>(
    () => (new Date().getDay() as Weekday) ?? 3
  );

  useEffect(() => {
    const syncClock = () => {
      setRealTime(getCurrentTimeStr());
      setTodayWeekday((new Date().getDay() as Weekday) ?? 3);
    };
    const timer = window.setInterval(syncClock, 10_000);
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, []);

  const effectiveState: AppState = state.useRealTime
    ? { ...state, simTime: realTime }
    : state;

  // --- Lịch do backend tính (POST /api/schedule) mỗi khi dữ liệu hoặc giờ thay đổi ---
  const [schedule, setSchedule] = useState<ScheduleResult | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [handledKeys, setHandledKeys] = useState<string[]>([]);
  const emailedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    fetchSchedule(effectiveState, handledKeys)
      .then((res) => {
        if (cancelled) return;
        setSchedule(res);
        setApiError(null);
      })
      .catch((err: Error) => {
        if (!cancelled) setApiError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [state, realTime, handledKeys]);

  // Việc đã qua 3/4 thời gian: backend tính, frontend chỉ hiển thị hộp thoại
  const dueSoon = schedule?.dueSoon ?? null;

  useEffect(() => {
    if (!dueSoon || !state.emailRemindersEnabled || !state.notifyEmail) return;
    const key = `${dueSoon.taskId}:${dueSoon.endMins}`;
    if (emailedRef.current.has(key)) return;
    emailedRef.current.add(key);
    sendDeadlineEmail({
      to: state.notifyEmail,
      taskName: dueSoon.name,
      start: dueSoon.start,
      end: dueSoon.end,
      minutesLeft: dueSoon.minutesLeft,
    }).catch((err) => console.warn('Gửi email nhắc nhở thất bại:', err.message));
  }, [dueSoon, state.emailRemindersEnabled, state.notifyEmail]);

  const mergeTasks = (returned: Task[]) =>
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        const updated = returned.find((x) => x.id === t.id);
        return updated ? { ...t, ...updated } : t;
      }),
    }));

  const handleExtendDeadline = async (minutes: number) => {
    if (!dueSoon) return;
    const { taskId, endMins } = dueSoon;
    try {
      const res = await extendTask(effectiveState, taskId, minutes);
      mergeTasks(res.tasks);
      setHandledKeys((prev) => [...prev, `${taskId}:${endMins}`]);
    } catch (err) {
      setApiError((err as Error).message);
    }
  };

  const handleOnTime = () => {
    if (!dueSoon) return;
    setHandledKeys((prev) => [...prev, `${dueSoon.taskId}:${dueSoon.endMins}`]);
  };

  const selectedFeedbackTask = state.tasks.find((t) => t.id === feedbackTaskId);

  const handleToggleRealTime = () => {
    setRealTime(getCurrentTimeStr());
    setState((prev) => ({
      ...prev,
      useRealTime: !prev.useRealTime,
    }));
  };

  const handleSetSimTime = (time: string) => {
    setState((prev) => ({ ...prev, useRealTime: false, simTime: time }));
    if (time === '22:00') {
      if (state.soundEnabled) playGentleChime();
      setActiveTab('summary');
    }
  };

  const handleSelectDay = (day: Weekday) => {
    setState((prev) => ({ ...prev, selectedDay: day }));
  };

  const handleToggleCancelFixed = (eventId: string) => {
    const key = `${state.selectedDay}:${eventId}`;
    setState((prev) => {
      const exists = prev.cancelledKeys.includes(key);
      return {
        ...prev,
        cancelledKeys: exists
          ? prev.cancelledKeys.filter((k) => k !== key)
          : [...prev.cancelledKeys, key],
      };
    });
  };

  const handleSaveWeeklyEvent = (event: Omit<WeeklyEvent, 'id'>, editId?: string) => {
    const newId = editId ?? `w_${Date.now()}`;
    const savedEvent: WeeklyEvent = { ...event, id: newId };
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          weeklyEvents: prev.weeklyEvents.map((ev) => (ev.id === editId ? savedEvent : ev)),
        };
      }
      return {
        ...prev,
        weeklyEvents: [...prev.weeklyEvents, savedEvent],
      };
    });
  };

  const handleToggleWeeklyEnabled = (id: string) => {
    let updatedEv: WeeklyEvent | undefined;
    setState((prev) => ({
      ...prev,
      weeklyEvents: prev.weeklyEvents.map((ev) => {
        if (ev.id !== id) return ev;
        updatedEv = { ...ev, enabled: !ev.enabled };
        return updatedEv;
      }),
    }));
  };

  const handleDeleteWeeklyEvent = (id: string) => {
    setState((prev) => ({
      ...prev,
      weeklyEvents: prev.weeklyEvents.filter((ev) => ev.id !== id),
    }));
  };

  const handleAddEmergencyEvent = (
    name: string,
    start: number,
    end: number,
    location: string
  ) => {
    const newEv = {
      id: `o_${Date.now()}`,
      name,
      day: state.selectedDay,
      start,
      end,
      location,
    };
    setState((prev) => ({
      ...prev,
      oneOffEvents: [...prev.oneOffEvents, { ...newEv, day: prev.selectedDay }],
    }));
  };

  const handleAddTask = (taskInput: {
    name: string;
    D: number;
    I: number;
    E: number;
    U: number;
    startAt?: string;
    dueAt?: string;
  }) => {
    const newTask: Task = {
      id: `t_${Date.now()}`,
      name: taskInput.name,
      D: taskInput.D,
      I: taskInput.I,
      E: taskInput.E,
      U: taskInput.U,
      overdue: false,
      done: false,
      ...(taskInput.startAt ? { startAt: taskInput.startAt } : {}),
      ...(taskInput.dueAt ? { dueAt: taskInput.dueAt } : {}),
    };
    setState((prev) => ({
      ...prev,
      tasks: [...prev.tasks, newTask],
    }));
  };

  const handleDropTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };

  const handleSubmitFeedback = async (type: FeedbackType) => {
    if (!feedbackTaskId) return;
    const taskId = feedbackTaskId;
    const completedDay = state.selectedDay;
    const completedDate = getDateForWeekday(completedDay);
    setFeedbackTaskId(null);
    try {
      const res = await submitFeedback(effectiveState, taskId, type);
      if (state.soundEnabled) playGentleChime();
      const stampedTasks = res.tasks.map((t) => {
        if (t.id === taskId && (type === 'exact' || type === 'early')) {
          return { ...t, completedDay, completedDate };
        }
        return t;
      });
      setState((prev) => ({ ...prev, C: res.C }));
      mergeTasks(stampedTasks);
    } catch (err) {
      setApiError((err as Error).message);
    }
  };

  const navItems: { id: TabId; label: string; Icon: typeof Calendar }[] = [
    { id: 'today', label: 'Hôm nay', Icon: Calendar },
    { id: 'tasks', label: 'Công việc', Icon: ListTodo },
    { id: 'summary', label: 'Tổng kết', Icon: BarChart2 },
    { id: 'settings', label: 'Thiết lập', Icon: SlidersHorizontal },
  ];

  return (
    <div className="min-h-dvh w-full bg-[#f8fafc] flex flex-col">
      {/* Thanh điều hướng Web trên cùng */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shrink-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-sm shrink-0">
                T
              </div>
              <div className="min-w-0">
                <span className="text-base font-bold text-slate-900 tracking-tight block leading-none">
                  TASKRIS
                </span>
                <span className="text-[11px] text-slate-400 font-medium md:hidden">
                  {TAB_TITLES[activeTab]}
                </span>
              </div>
            </div>

            <nav
              aria-label="Điều hướng chính"
              className="hidden md:flex items-center gap-1"
            >
              {navItems.map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={isActive ? 2.3 : 1.9} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-100 text-xs font-semibold text-blue-700 tabular-nums shrink-0">
              C = {state.C.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Tab bar trên màn hình hẹp */}
        <nav
          aria-label="Điều hướng màn hình nhỏ"
          className="md:hidden border-t border-slate-100 grid grid-cols-4 px-2"
        >
          {navItems.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`py-2.5 flex items-center justify-center gap-1.5 text-xs border-b-2 transition-colors ${
                  isActive
                    ? 'border-blue-600 text-blue-600 font-bold'
                    : 'border-transparent text-slate-500 hover:text-slate-800 font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Nội dung chính dạng Web */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {apiError && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
          >
            {apiError}
          </div>
        )}

        {!schedule && activeTab !== 'settings' && (
          <p className="text-xs text-slate-500 text-center py-12">
            {apiError ? 'Chưa tải được lịch từ máy chủ.' : 'Đang tải lịch…'}
          </p>
        )}

        {schedule && activeTab === 'today' && (
          <TodayTab
            state={effectiveState}
            schedule={schedule}
            todayWeekday={todayWeekday}
            onSelectDay={handleSelectDay}
            onToggleRealTime={handleToggleRealTime}
            onSetSimTime={handleSetSimTime}
            onToggleCancelFixed={handleToggleCancelFixed}
            onOpenFeedback={setFeedbackTaskId}
            onGoToSummary={() => setActiveTab('summary')}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {schedule && activeTab === 'tasks' && (
          <TasksTab
            state={effectiveState}
            schedule={schedule}
            onAddTask={handleAddTask}
            onDropTask={handleDropTask}
            onOpenFeedback={setFeedbackTaskId}
          />
        )}

        {schedule && activeTab === 'summary' && (
          <SummaryTab state={effectiveState} schedule={schedule} />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            state={state}
            onResetC={() => setState((prev) => ({ ...prev, C: 1.0 }))}
            onChangeDebtLimit={(limit) =>
              setState((prev) => ({ ...prev, debtLimit: limit }))
            }
            onToggleGate={() =>
              setState((prev) => ({
                ...prev,
                energyGateEnabled: !prev.energyGateEnabled,
              }))
            }
            onToggleSound={() =>
              setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            onToggleEmail={() =>
              setState((prev) => ({
                ...prev,
                emailRemindersEnabled: !prev.emailRemindersEnabled,
              }))
            }
            onChangeEmail={(email) =>
              setState((prev) => ({ ...prev, notifyEmail: email }))
            }
            onSaveWeeklyEvent={handleSaveWeeklyEvent}
            onToggleWeeklyEnabled={handleToggleWeeklyEnabled}
            onDeleteWeeklyEvent={handleDeleteWeeklyEvent}
            onAddEmergencyEvent={handleAddEmergencyEvent}
            onResetDemoData={() => {
              const fresh = createInitialState();
              setState(fresh);
              setActiveTab('today');
            }}
          />
        )}
      </main>

      {/* Hộp thoại gia hạn khi việc sắp hết giờ */}
      <DeadlineModal info={dueSoon} onExtend={handleExtendDeadline} onOnTime={handleOnTime} />

      {/* Hộp thoại phản hồi tiến độ */}
      <FeedbackModal
        taskName={selectedFeedbackTask?.name ?? null}
        onSubmit={handleSubmitFeedback}
        onClose={() => setFeedbackTaskId(null)}
      />
    </div>
  );
}
