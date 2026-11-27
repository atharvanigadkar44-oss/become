export type DayKey = string; // YYYY-MM-DD

export type ThemeMode = 'light' | 'dark' | 'system';
export type MotionOverride = 'auto' | 'reduced' | 'off';
export type MotionLevel = 'full' | 'reduced' | 'off';
export type ScoreWindow = 7 | 30 | 90 | 'all';

export type HabitSchedule =
  | { type: 'daily' }
  | { type: 'weekdays'; weekdays: number[] }
  | { type: 'times_per_week'; timesPerWeek: number }
  | { type: 'every_n_days'; intervalDays: number }
  | { type: 'monthly_dates'; monthDays: number[] };

export type HabitStatus = 'active' | 'paused' | 'archived' | 'deleted';

export interface HabitReminder {
  enabled: boolean;
  time: string; // HH:mm
  days: number[]; // 0..6
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  icon?: string;
  colorToken?: string;
  schedule: HabitSchedule;
  targetPerDay: number;
  startDate: DayKey;
  endDate: DayKey | null;
  status: HabitStatus;
  sortOrder: number;
  reminder: HabitReminder;
  createdAt: string;
  updatedAt: string;
}

export interface HabitVersion {
  id: string;
  habitId: string;
  validFrom: DayKey;
  name: string;
  categoryName: string;
  schedule: HabitSchedule;
  targetPerDay: number;
  startDate: DayKey;
  createdAt: string;
  updatedAt: string;
}

export interface PauseInterval {
  id: string;
  habitId: string;
  from: DayKey;
  to: DayKey | null;
  createdAt: string;
  updatedAt: string;
}

export type DayRecordStatus = 'completed' | 'skipped' | 'missed-explicit' | 'none';

export interface DayRecordSnapshot {
  name: string;
  categoryName: string;
  scheduled: boolean;
  target: number;
}

export interface DayRecord {
  id: string;
  habitId: string;
  date: DayKey;
  status: DayRecordStatus;
  count: number;
  completedAt: string | null;
  note: string;
  edited?: boolean;
  snapshot: DayRecordSnapshot;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type AchievementKey =
  | 'first_completion'
  | 'streak_3'
  | 'streak_7'
  | 'streak_14'
  | 'streak_30'
  | 'streak_60'
  | 'streak_100'
  | 'streak_365'
  | 'perfect_week'
  | 'perfect_month'
  | 'completions_100'
  | 'completions_500'
  | 'completions_1000'
  | 'comeback'
  | 'consistency_80_30d'
  | 'full_week_3_habits';

export interface Achievement {
  id: string;
  key: AchievementKey;
  unlockedAt: string;
  context?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  id: string; // 'user-settings'
  theme: ThemeMode;
  name: string;
  timezone: string;
  rolloverHour: number; // 0..4
  weekStart: 0 | 1; // 0 = Sun, 1 = Mon
  streakThreshold: 100 | 80;
  motionOverride: MotionOverride;
  particlesEnabled: boolean;
  hapticsEnabled: boolean;
  notificationsEnabled: boolean;
  dailySummaryEnabled: boolean;
  dailySummaryTime: string;
  soundEnabled: boolean;
  onboardingDone: boolean;
  scoreWindowDefault: ScoreWindow;
  aiCoachingEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InsightReport {
  id: string;
  periodKey: string;
  periodType: 'weekly' | 'monthly';
  periodLabel: string;
  fromDate: DayKey;
  toDate: DayKey;
  generatedAt: string;
  summary: string;
  score: number | null;
  completedSlots: number;
  eligibleSlots: number;
  wins: string[];
  risks: string[];
  suggestions: string[];
  focus: string;
  aiNarrative?: string;
  aiGeneratedAt?: string;
}

export interface BackupSnapshot {
  id: string;
  dayKey: DayKey;
  createdAt: string;
  payloadJson: string;
  habitCount: number;
  recordCount: number;
}

export interface BecomingBackupPayload {
  schemaVersion: number;
  app: 'Becoming';
  exportedAt: string;
  settings: Omit<Settings, 'id'>;
  categories: Category[];
  habits: Habit[];
  habitVersions: HabitVersion[];
  pauseIntervals: PauseInterval[];
  dayRecords: DayRecord[];
  achievements: Achievement[];
}
