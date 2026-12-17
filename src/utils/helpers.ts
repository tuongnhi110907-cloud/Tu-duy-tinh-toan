import { AppState, Weekday } from '../types/taskris';

// Chỉ còn các hàm hiển thị / dữ liệu mẫu. Thuật toán xếp lịch nằm ở python_backend/scheduler.py.
export type { ScheduleResult } from '../types/taskris';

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

export interface RollingDayInfo {
  value: Weekday;
  short: string;
  label: string;
  dateStr: string;
  shortDate: string;
  offset: number;
}

export function formatLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRollingWeekdays(baseDate = new Date()): RollingDayInfo[] {
  const result: RollingDayInfo[] = [];
  for (let offset = -2; offset <= 4; offset++) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
    const weekday = d.getDay() as Weekday;
    const meta = WEEKDAYS_ORDERED.find((w) => w.value === weekday)!;
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    result.push({
      value: weekday,
      short: meta.short,
      label: meta.label,
      dateStr: formatLocalDateStr(d),
      shortDate: `${dd}/${mm}`,
      offset,
    });
  }
  return result;
}

export function getDateForWeekday(day: Weekday, baseDate = new Date()): string {
  const rolling = getRollingWeekdays(baseDate);
  return rolling.find((r) => r.value === day)?.dateStr ?? formatLocalDateStr(baseDate);
}

export function formatShortDateTime(isoLocal?: string): string {
  if (!isoLocal || isoLocal.length < 16) return '';
  const [, month, day] = isoLocal.slice(0, 10).split('-');
  const time = isoLocal.slice(11, 16);
  if (!day || !month) return isoLocal;
  return `${day}/${month} ${time}`;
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

export function getCurrentTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function createInitialState(): AppState {
  const todayDay = (new Date().getDay() as Weekday) ?? 3;
  return {
    useRealTime: true,
    simTime: '10:45',
    selectedDay: todayDay,
    C: 1.0,
    initialC: 1.0,
    debtLimit: 120,
    energyGateEnabled: true,
    soundEnabled: true,
    emailRemindersEnabled: false,
    notifyEmail: '',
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
