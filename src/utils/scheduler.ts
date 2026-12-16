import {
  ActiveFixedEvent,
  AppState,
  ComputedTask,
  OneOffEvent,
  Task,
  TimelineItem,
  Weekday,
  WeeklyEvent,
} from '../types/taskris';

export const WEEKDAYS_ORDERED: { value: Weekday; short: string; label: string }[] = [
  { value: 1, short: 'T2', label: 'Thứ 2' },
  { value: 2, short: 'T3', label: 'Thứ 3' },
  { value: 3, short: 'T4', label: 'Thứ 4' },
  { value: 4, short: 'T5', label: 'Thứ 5' },
  { value: 5, short: 'T6', label: 'Thứ 6' },
  { value: 6, short: 'T7', label: 'Thứ 7' },
  { value: 0, short: 'CN', label: 'Chủ nhật' },
];

export function getWeekdayLabel(day: Weekday): string {
  return WEEKDAYS_ORDERED.find((d) => d.value === day)?.label ?? 'Thứ 2';
}

export function getWeekdayShort(day: Weekday): string {
  return WEEKDAYS_ORDERED.find((d) => d.value === day)?.short ?? 'T2';
}

export function formatDaysSummary(days: Weekday[]): string {
  const ordered = WEEKDAYS_ORDERED.filter((w) => days.includes(w.value)).map((w) => w.short);
  if (ordered.length === 7) return 'Hằng ngày';
  if (ordered.length === 0) return 'Chưa chọn ngày';
  return ordered.join(' · ');
}

export function minsToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timeToMins(str: string): number {
  const [h, m] = str.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function inferTaskAttributes(name: string): { D: number; I: number; E: number; U: number } {
  const lower = name.toLowerCase();
  if (lower.includes('lab') || lower.includes('code') || lower.includes('lập trình')) {
    return { D: 90, I: 5, E: 5, U: 4 };
  }
  if (lower.includes('báo cáo') || lower.includes('đồ án') || lower.includes('thi')) {
    return { D: 90, I: 5, E: 4, U: 4 };
  }
  if (lower.includes('toán') || lower.includes('ôn')) {
    return { D: 60, I: 4, E: 5, U: 3 };
  }
  if (lower.includes('email') || lower.includes('đọc')) {
    return { D: 30, I: 2, E: 1, U: 2 };
  }
  return { D: 30, I: 3, E: 2, U: 2 };
}

export function calcPriority(task: Task, penalty = 0): number {
  const effectiveE = Math.min(5, task.E + penalty);
  let score = 0.4 * task.I + 0.45 * task.U + 0.15 * (6 - effectiveE);
  if (task.overdue) score += 2.0;
  return Number(score.toFixed(2));
}

export function getActiveFixedEventsForDay(
  weeklyEvents: WeeklyEvent[],
  oneOffEvents: OneOffEvent[],
  cancelledKeys: string[],
  day: Weekday
): ActiveFixedEvent[] {
  const cancelSet = new Set(cancelledKeys);

  const recurring: ActiveFixedEvent[] = weeklyEvents
    .filter((ev) => ev.enabled && ev.days.includes(day))
    .map((ev) => ({
      id: ev.id,
      name: ev.name,
      start: ev.start,
      end: ev.end,
      location: ev.location,
      cancelled: cancelSet.has(`${day}:${ev.id}`),
      source: 'weekly',
    }));

  const oneOff: ActiveFixedEvent[] = oneOffEvents
    .filter((ev) => ev.day === day)
    .map((ev) => ({
      id: ev.id,
      name: ev.name,
      start: ev.start,
      end: ev.end,
      location: ev.location,
      cancelled: cancelSet.has(`${day}:${ev.id}`),
      source: 'oneoff',
    }));

  return [...recurring, ...oneOff].sort((a, b) => a.start - b.start);
}

export interface ScheduleResult {
  fixedForDay: ActiveFixedEvent[];
  scheduledTimeline: TimelineItem[];
  deferredTasks: ComputedTask[];
  pendingTasks: ComputedTask[];
  totalDeferredMins: number;
  freeMinutesLeft: number;
}

export function computeSchedule(state: AppState): ScheduleResult {
  const allFixedForDay = getActiveFixedEventsForDay(
    state.weeklyEvents,
    state.oneOffEvents,
    state.cancelledKeys,
    state.selectedDay
  );
  const activeFixed = allFixedForDay.filter((f) => !f.cancelled).sort((a, b) => a.start - b.start);

  const pendingTasks: ComputedTask[] = state.tasks
    .filter((t) => !t.done)
    .map((t) => ({
      ...t,
      P: 0,
      realD: 30,
      status: 'deferred',
    }));

  let prevHeavy = false;
  pendingTasks.forEach((t) => {
    const penalty = prevHeavy && t.E >= 4 ? 1 : 0;
    t.P = calcPriority(t, penalty);
    t.realD = Math.max(30, Math.round((t.D * state.C) / 15) * 15);
    prevHeavy = t.E >= 4;
  });
  pendingTasks.sort((a, b) => b.P - a.P);

  // Free slots from 08:00 to 22:30
  let cursor = 8 * 60;
  const dayEnd = 22 * 60 + 30;
  const freeSlots: { start: number; end: number }[] = [];

  activeFixed.forEach((f) => {
    if (f.start > cursor) {
      freeSlots.push({ start: cursor, end: Math.min(f.start, dayEnd) });
    }
    cursor = Math.max(cursor, f.end);
  });
  if (cursor < dayEnd) {
    freeSlots.push({ start: cursor, end: dayEnd });
  }

  const scheduledTimeline: TimelineItem[] = activeFixed.map((f) => ({
    type: 'fixed',
    ...f,
  }));

  const deferredTasks: ComputedTask[] = [];

  pendingTasks.forEach((task) => {
    let placed = false;
    for (let i = 0; i < freeSlots.length; i++) {
      const slot = freeSlots[i];
      if (state.energyGateEnabled && slot.start >= 21 * 60 && task.E >= 4) {
        continue;
      }
      if (slot.end - slot.start >= task.realD) {
        task.scheduledStart = slot.start;
        task.scheduledEnd = slot.start + task.realD;
        task.status = 'scheduled';
        scheduledTimeline.push({ type: 'task', ...task });
        slot.start += task.realD;
        placed = true;
        break;
      }
    }
    if (!placed) {
      task.status = 'deferred';
      deferredTasks.push(task);
    }
  });

  scheduledTimeline.sort((a, b) => {
    const aStart = a.type === 'fixed' ? a.start : (a.scheduledStart ?? 0);
    const bStart = b.type === 'fixed' ? b.start : (b.scheduledStart ?? 0);
    return aStart - bStart;
  });

  const totalDeferredMins = deferredTasks.reduce((acc, t) => acc + t.realD, 0);
  const freeMinutesLeft = freeSlots.reduce((acc, s) => acc + Math.max(0, s.end - s.start), 0);

  return {
    fixedForDay: allFixedForDay,
    scheduledTimeline,
    deferredTasks,
    pendingTasks,
    totalDeferredMins,
    freeMinutesLeft,
  };
}

export function findWeeklyConflicts(
  weeklyEvents: WeeklyEvent[],
  days: Weekday[],
  start: number,
  end: number,
  excludeId?: string
): { day: Weekday; eventName: string; start: number; end: number }[] {
  const conflicts: { day: Weekday; eventName: string; start: number; end: number }[] = [];
  days.forEach((day) => {
    weeklyEvents.forEach((ev) => {
      if (!ev.enabled || ev.id === excludeId) return;
      if (!ev.days.includes(day)) return;
      if (start < ev.end && end > ev.start) {
        conflicts.push({
          day,
          eventName: ev.name,
          start: ev.start,
          end: ev.end,
        });
      }
    });
  });
  return conflicts;
}

export function createInitialState(): AppState {
  const todayDay = (new Date().getDay() as Weekday) ?? 3;
  return {
    simTime: '10:45',
    selectedDay: todayDay,
    C: 1.0,
    initialC: 1.0,
    debtLimit: 120,
    energyGateEnabled: true,
    soundEnabled: true,
    weeklyEvents: [
      {
        id: 'w1',
        name: 'Lập trình web',
        days: [1, 3, 5],
        start: 11 * 60,
        end: 12 * 60 + 30,
        location: 'Phòng B203',
        enabled: true,
      },
      {
        id: 'w2',
        name: 'Họp nhóm đồ án',
        days: [3, 6],
        start: 16 * 60,
        end: 17 * 60,
        location: 'Google Meet',
        enabled: true,
      },
      {
        id: 'w3',
        name: 'Cấu trúc dữ liệu & Giải thuật',
        days: [2, 4],
        start: 8 * 60 + 30,
        end: 10 * 60 + 30,
        location: 'Phòng C102',
        enabled: true,
      },
      {
        id: 'w4',
        name: 'Thực hành Hệ điều hành',
        days: [2, 5],
        start: 13 * 60 + 30,
        end: 15 * 60 + 30,
        location: 'Phòng Lab A3',
        enabled: true,
      },
      {
        id: 'w5',
        name: 'Thể thao & Phục hồi',
        days: [1, 4, 0],
        start: 17 * 60 + 30,
        end: 18 * 60 + 30,
        location: 'Sân vận động',
        enabled: true,
      },
    ],
    oneOffEvents: [],
    cancelledKeys: [],
    tasks: [
      {
        id: 't1',
        name: 'Nộp bài tập Tư duy tính toán',
        D: 60,
        I: 5,
        U: 5,
        E: 4,
        overdue: true,
        done: false,
      },
      {
        id: 't2',
        name: 'Hoàn thiện báo cáo thực tập',
        D: 90,
        I: 5,
        U: 4,
        E: 4,
        overdue: false,
        done: false,
      },
      {
        id: 't3',
        name: 'Check email',
        D: 30,
        I: 2,
        U: 3,
        E: 1,
        overdue: false,
        done: false,
      },
    ],
  };
}

export function playGentleChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14); // A5
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // Ignore audio context restrictions
  }
}
