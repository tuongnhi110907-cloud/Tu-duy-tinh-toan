import { AppState, FeedbackType, ScheduleResult, Task, Weekday, WeeklyEvent } from '../types/taskris';
import { getDateForWeekday } from '../utils/helpers';

// Gọi backend FastAPI. Dev: Vite proxy '/api' -> localhost:8000. Deploy: đặt VITE_API_BASE.
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Không kết nối được máy chủ xử lý lịch.');
  }
  if (!res.ok) {
    let detail = `Lỗi ${res.status}`;
    try {
      const data = await res.json();
      if (typeof data.detail === 'string') detail = data.detail;
    } catch {
      /* giữ thông báo mặc định */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export interface AiContext {
  simTime: string;
  dayLabel: string;
  C: number;
  debtLimit: number;
  fixed: { name: string; start: string; end: string }[];
  scheduled: { name: string; start: string; end: string; I: number; U: number; E: number }[];
  deferred: { name: string; mins: number; I: number; U: number; E: number }[];
  doneCount: number;
  totalCount: number;
}

export const askAiPlan = (context: AiContext, question?: string) =>
  post<{ text: string }>('/api/ai-plan', { context, question: question || null });

export const sendTestEmail = (to: string) =>
  post<{ ok: boolean }>('/api/send-reminder', { to, kind: 'test' });

export const sendDeadlineEmail = (p: {
  to: string;
  taskName: string;
  start: string;
  end: string;
  minutesLeft: number;
}) => post<{ ok: boolean }>('/api/send-reminder', { ...p, kind: 'deadline' });

// ---------- Thuật toán xếp lịch chạy ở backend Python ----------
// Chỉ gửi các trường backend cần (không gửi email người dùng).
const toPayload = (state: AppState) => ({
  useRealTime: state.useRealTime,
  simTime: state.simTime,
  selectedDay: state.selectedDay,
  selectedDate: getDateForWeekday(state.selectedDay),
  C: state.C,
  initialC: state.initialC,
  debtLimit: state.debtLimit,
  energyGateEnabled: state.energyGateEnabled,
  weeklyEvents: state.weeklyEvents,
  oneOffEvents: state.oneOffEvents,
  cancelledKeys: state.cancelledKeys,
  tasks: state.tasks,
});

export const fetchSchedule = (state: AppState, handledKeys: string[]) =>
  post<ScheduleResult>('/api/schedule', { ...toPayload(state), handledKeys });

export const submitFeedback = (state: AppState, taskId: string, feedbackType: FeedbackType) =>
  post<{ C: number; tasks: Task[] }>('/api/feedback', {
    state: toPayload(state),
    taskId,
    feedbackType,
  });

export const extendTask = (state: AppState, taskId: string, minutes: number) =>
  post<{ tasks: Task[] }>('/api/extend', { state: toPayload(state), taskId, minutes });

export const inferTask = (name: string) =>
  post<{ D: number; I: number; E: number; U: number }>('/api/infer-task', { name });

export const fetchConflicts = (
  weeklyEvents: WeeklyEvent[],
  days: Weekday[],
  start: number,
  end: number,
  excludeId?: string | null
) =>
  post<{ conflicts: { day: Weekday; eventName: string; start: number; end: number }[] }>(
    '/api/conflicts',
    { weeklyEvents, days, start, end, excludeId: excludeId ?? null }
  );
