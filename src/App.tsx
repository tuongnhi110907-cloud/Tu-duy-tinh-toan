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
import { createInitialState, playGentleChime } from './utils/helpers';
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
  summary: 'Tổng kết ngày',
  settings: 'Thiết lập',
};

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [feedbackTaskId, setFeedbackTaskId] = useState<string | null>(null);

  const todayWeekday = (new Date().getDay() as Weekday) ?? 3;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // --- Lịch do backend Python tính (POST /api/schedule) mỗi khi dữ liệu thay đổi ---
  const [schedule, setSchedule] = useState<ScheduleResult | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [handledKeys, setHandledKeys] = useState<string[]>([]);
  const emailedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    fetchSchedule(state, handledKeys)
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
  }, [state, handledKeys]);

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
      const res = await extendTask(state, taskId, minutes);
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

  const handleSetSimTime = (time: string) => {
    setState((prev) => ({ ...prev, simTime: time }));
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
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          weeklyEvents: prev.weeklyEvents.map((ev) =>
            ev.id === editId ? { ...event, id: editId } : ev
          ),
        };
      }
      return {
        ...prev,
        weeklyEvents: [
          ...prev.weeklyEvents,
          { ...event, id: `w_${Date.now()}` },
        ],
      };
    });
  };

  const handleToggleWeeklyEnabled = (id: string) => {
    setState((prev) => ({
      ...prev,
      weeklyEvents: prev.weeklyEvents.map((ev) =>
        ev.id === id ? { ...ev, enabled: !ev.enabled } : ev
      ),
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
    setState((prev) => ({
      ...prev,
      oneOffEvents: [
        ...prev.oneOffEvents,
        {
          id: `o_${Date.now()}`,
          name,
          day: prev.selectedDay,
          start,
          end,
          location,
        },
      ],
    }));
  };

  const handleAddTask = (taskInput: {
    name: string;
    D: number;
    I: number;
    E: number;
    U: number;
  }) => {
    setState((prev) => ({
      ...prev,
      tasks: [
        ...prev.tasks,
        {
          id: `t_${Date.now()}`,
          name: taskInput.name,
          D: taskInput.D,
          I: taskInput.I,
          E: taskInput.E,
          U: taskInput.U,
          overdue: false,
          done: false,
        },
      ],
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
    setFeedbackTaskId(null);
    try {
      // Backend Python cập nhật hệ số C và thời lượng/trạng thái việc
      const res = await submitFeedback(state, taskId, type);
      if (state.soundEnabled) playGentleChime();
      setState((prev) => ({ ...prev, C: res.C }));
      mergeTasks(res.tasks);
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
    <div className="min-h-dvh w-full bg-slate-100 flex justify-center">
      {/* Khung ứng dụng mobile màn hình dọc toàn phần (không viền điện thoại) */}
      <div className="w-full sm:max-w-[460px] min-h-dvh bg-[#f8fafc] sm:border-x sm:border-slate-200 flex flex-col relative">
        {/* Top App Bar gọn nhẹ */}
        <header className="sticky top-0 z-30 h-14 px-4 bg-white/95 backdrop-blur-md border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-sm shrink-0">
              T
            </div>
            <h1 className="text-base font-bold text-slate-900 truncate">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <span className="text-xs font-semibold text-blue-700 tabular-nums shrink-0">
            C = {state.C.toFixed(2)}
          </span>
        </header>

        {/* Nội dung chính */}
        <main className="flex-1 p-4 pb-24">
          {apiError && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
            >
              {apiError}
            </div>
          )}

          {!schedule && activeTab !== 'settings' && (
            <p className="text-xs text-slate-500 text-center py-10">
              {apiError ? 'Chưa tải được lịch từ backend.' : 'Đang tải lịch từ backend…'}
            </p>
          )}

          {schedule && activeTab === 'today' && (
            <TodayTab
              state={state}
              schedule={schedule}
              todayWeekday={todayWeekday}
              onSelectDay={handleSelectDay}
              onSetSimTime={handleSetSimTime}
              onToggleCancelFixed={handleToggleCancelFixed}
              onOpenFeedback={setFeedbackTaskId}
              onGoToSummary={() => setActiveTab('summary')}
              onGoToSettings={() => setActiveTab('settings')}
            />
          )}

          {schedule && activeTab === 'tasks' && (
            <TasksTab
              state={state}
              schedule={schedule}
              onAddTask={handleAddTask}
              onDropTask={handleDropTask}
              onOpenFeedback={setFeedbackTaskId}
            />
          )}

          {schedule && activeTab === 'summary' && <SummaryTab state={state} schedule={schedule} />}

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

        {/* Bottom Navigation Bar cố định 4 tab */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full sm:max-w-[460px] z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center select-none">
          {navItems.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? 'text-blue-600' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span
                  className={`text-[11px] leading-none whitespace-nowrap ${
                    isActive ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Hỏi gia hạn khi việc sắp hết giờ */}
      <DeadlineModal info={dueSoon} onExtend={handleExtendDeadline} onOnTime={handleOnTime} />

      {/* Bottom Sheet phản hồi tiến độ */}
      <FeedbackModal
        taskName={selectedFeedbackTask?.name ?? null}
        onSubmit={handleSubmitFeedback}
        onClose={() => setFeedbackTaskId(null)}
      />
    </div>
  );
}
