import Dexie, { type Table } from 'dexie';
import type {
  Achievement,
  BackupSnapshot,
  Category,
  DayRecord,
  Habit,
  HabitVersion,
  InsightReport,
  PauseInterval,
  Settings,
} from '../../types';
import { getDeviceTimezone } from '../dates';

export const DEFAULT_CATEGORIES: Omit<Category, 'createdAt' | 'updatedAt'>[] = [
  { id: 'cat-health', name: 'Health', icon: 'HeartPulse', isDefault: true, sortOrder: 0 },
  { id: 'cat-fitness', name: 'Fitness', icon: 'Dumbbell', isDefault: true, sortOrder: 1 },
  { id: 'cat-education', name: 'Education', icon: 'BookOpen', isDefault: true, sortOrder: 2 },
  { id: 'cat-productivity', name: 'Productivity', icon: 'CheckSquare', isDefault: true, sortOrder: 3 },
  { id: 'cat-personal-dev', name: 'Personal development', icon: 'Compass', isDefault: true, sortOrder: 4 },
  { id: 'cat-mindfulness', name: 'Mindfulness', icon: 'Wind', isDefault: true, sortOrder: 5 },
  { id: 'cat-creativity', name: 'Creativity', icon: 'Palette', isDefault: true, sortOrder: 6 },
];

export function createDefaultSettings(): Settings {
  const now = new Date().toISOString();
  return {
    id: 'user-settings',
    theme: 'system',
    name: '',
    timezone: getDeviceTimezone(),
    rolloverHour: 0,
    weekStart: 1,
    streakThreshold: 100,
    motionOverride: 'auto',
    particlesEnabled: true,
    hapticsEnabled: true,
    notificationsEnabled: false,
    dailySummaryEnabled: false,
    dailySummaryTime: '20:00',
    soundEnabled: false,
    onboardingDone: false,
    scoreWindowDefault: 30,
    aiCoachingEnabled: false,
    createdAt: now,
    updatedAt: now,
  };
}

export class BecomingDatabase extends Dexie {
  habits!: Table<Habit, string>;
  habitVersions!: Table<HabitVersion, string>;
  pauseIntervals!: Table<PauseInterval, string>;
  dayRecords!: Table<DayRecord, string>;
  categories!: Table<Category, string>;
  achievements!: Table<Achievement, string>;
  settings!: Table<Settings, string>;
  insightReports!: Table<InsightReport, string>;
  backupSnapshots!: Table<BackupSnapshot, string>;

  constructor() {
    super('BecomingDB');

    this.version(1).stores({
      habits: 'id, status, categoryId, sortOrder',
      habitVersions: 'id, habitId, validFrom, [habitId+validFrom]',
      pauseIntervals: 'id, habitId, from, to',
      dayRecords: 'id, habitId, date, [habitId+date]',
      categories: 'id, sortOrder, name',
      achievements: 'id, &key',
      settings: 'id',
      insightReports: 'id, &periodKey, periodType',
      backupSnapshots: 'id, dayKey, createdAt',
    });
  }
}

export const db = new BecomingDatabase();

export interface DbHealthState {
  storageMode: 'indexeddb' | 'memory';
  errorMessage: string | null;
  repairedCount: number;
}

export const dbHealth: DbHealthState = {
  storageMode: 'indexeddb',
  errorMessage: null,
  repairedCount: 0,
};

export async function initializeDatabase(): Promise<DbHealthState> {
  try {
    await db.open();
    const now = new Date().toISOString();

    const catCount = await db.categories.count();
    if (catCount === 0) {
      await db.categories.bulkPut(
        DEFAULT_CATEGORIES.map((c) => ({
          ...c,
          createdAt: now,
          updatedAt: now,
        }))
      );
    }

    const existingSettings = await db.settings.get('user-settings');
    if (!existingSettings) {
      await db.settings.put(createDefaultSettings());
    }

    // Integrity check: repair duplicate [habitId+date] dayRecords and orphaned versions/pauses
    let repaired = 0;
    const allRecords = await db.dayRecords.toArray();
    const seen = new Map<string, DayRecord>();
    const duplicateIds: string[] = [];

    for (const r of allRecords) {
      const key = `${r.habitId}::${r.date}`;
      const prev = seen.get(key);
      if (!prev) {
        seen.set(key, r);
      } else {
        // Keep the more recently updated record
        if (r.updatedAt > prev.updatedAt) {
          duplicateIds.push(prev.id);
          seen.set(key, r);
        } else {
          duplicateIds.push(r.id);
        }
      }
    }

    if (duplicateIds.length > 0) {
      await db.dayRecords.bulkDelete(duplicateIds);
      repaired += duplicateIds.length;
    }

    // Remove orphaned versions / pause intervals pointing to nonexistent habits
    const habitIds = new Set((await db.habits.toArray()).map((h) => h.id));
    const orphanVersions = (await db.habitVersions.toArray())
      .filter((v) => !habitIds.has(v.habitId))
      .map((v) => v.id);
    if (orphanVersions.length > 0) {
      await db.habitVersions.bulkDelete(orphanVersions);
      repaired += orphanVersions.length;
    }

    const orphanPauses = (await db.pauseIntervals.toArray())
      .filter((p) => !habitIds.has(p.habitId))
      .map((p) => p.id);
    if (orphanPauses.length > 0) {
      await db.pauseIntervals.bulkDelete(orphanPauses);
      repaired += orphanPauses.length;
    }

    dbHealth.storageMode = 'indexeddb';
    dbHealth.errorMessage = null;
    dbHealth.repairedCount = repaired;
    if (repaired > 0) {
      console.info(`[BecomingDB] Repaired ${repaired} integrity issue(s) on startup.`);
    }
    return dbHealth;
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'IndexedDB is unavailable in this browser context.';
    dbHealth.storageMode = 'memory';
    dbHealth.errorMessage = `Local database storage unavailable (${message}). Running in temporary session memory — export your data before closing.`;
    return dbHealth;
  }
}
