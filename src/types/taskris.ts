export type TabId = 'today' | 'tasks' | 'summary' | 'settings';

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Task {
  id: string;
  name: string;
  D: number; // Estimated duration in minutes
  I: number; // Importance 1-5
  U: number; // Urgency 1-5
  E: number; // Energy demand 1-5
  overdue: boolean;
  done: boolean;
  startAt?: string; // YYYY-MM-DDTHH:mm
  dueAt?: string; // YYYY-MM-DDTHH:mm
  completedDay?: Weekday;
  completedDate?: string; // YYYY-MM-DD
  createdAt?: number;
}

export interface ComputedTask extends Task {
  P: number;
  realD: number;
  status: 'scheduled' | 'deferred';
  scheduledStart?: number;
  scheduledEnd?: number;
}

export interface WeeklyEvent {
  id: string;
  name: string;
  days: Weekday[];
  start: number; // Minutes from midnight
  end: number;
  location: string;
  enabled: boolean;
}

export interface OneOffEvent {
  id: string;
  name: string;
  day: Weekday;
  start: number;
  end: number;
  location: string;
}

export interface ActiveFixedEvent {
  id: string;
  name: string;
  start: number;
  end: number;
  location: string;
  cancelled: boolean;
  source: 'weekly' | 'oneoff';
}

export type TimelineItem =
  | ({ type: 'fixed' } & ActiveFixedEvent)
  | ({ type: 'task' } & ComputedTask);

export type FeedbackType = 'exact' | 'early' | 'late';

export interface AppState {
  useRealTime: boolean;
  simTime: string;
  selectedDay: Weekday;
  C: number;
  initialC: number;
  debtLimit: number;
  energyGateEnabled: boolean;
  soundEnabled: boolean;
  emailRemindersEnabled: boolean;
  notifyEmail: string;
  weeklyEvents: WeeklyEvent[];
  oneOffEvents: OneOffEvent[];
  cancelledKeys: string[]; // `${weekday}:${eventId}`
  tasks: Task[];
}

export interface DueSoon {
  taskId: string;
  name: string;
  start: string;
  end: string;
  endMins: number;
  minutesLeft: number;
}

// Kết quả do backend Python (POST /api/schedule) trả về
export interface ScheduleResult {
  fixedForDay: ActiveFixedEvent[];
  scheduledTimeline: TimelineItem[];
  deferredTasks: ComputedTask[];
  pendingTasks: ComputedTask[];
  totalDeferredMins: number;
  freeMinutesLeft: number;
  dueSoon: DueSoon | null;
}
