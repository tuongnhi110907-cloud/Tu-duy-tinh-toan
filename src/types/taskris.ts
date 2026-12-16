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
  simTime: string;
  selectedDay: Weekday;
  C: number;
  initialC: number;
  debtLimit: number;
  energyGateEnabled: boolean;
  soundEnabled: boolean;
  weeklyEvents: WeeklyEvent[];
  oneOffEvents: OneOffEvent[];
  cancelledKeys: string[]; // `${weekday}:${eventId}`
  tasks: Task[];
}
