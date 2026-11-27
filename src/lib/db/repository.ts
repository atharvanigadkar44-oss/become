import type {
  Achievement,
  BackupSnapshot,
  BecomingBackupPayload,
  Category,
  DayKey,
  DayRecord,
  DayRecordStatus,
  Habit,
  HabitSchedule,
  HabitVersion,
  InsightReport,
  PauseInterval,
  Settings,
} from '../../types';
import { addDaysToKey, getTodayKey } from '../dates';
import { isScheduled, resolveHabitVersionForDate } from '../schedule';
import { serializeBackupPayload } from '../backup';
import {
  createDefaultSettings,
  db,
  dbHealth,
  DEFAULT_CATEGORIES,
} from './index';

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// In-memory fallback store used ONLY if IndexedDB fails in private browsing/quota
const memoryStore = {
  habits: [] as Habit[],
  habitVersions: [] as HabitVersion[],
  pauseIntervals: [] as PauseInterval[],
  dayRecords: [] as DayRecord[],
  categories: DEFAULT_CATEGORIES.map((c) => ({
    ...c,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })) as Category[],
  achievements: [] as Achievement[],
  settings: createDefaultSettings(),
  insightReports: [] as InsightReport[],
  backupSnapshots: [] as BackupSnapshot[],
};

export interface AppDataBundle {
  habits: Habit[];
  habitVersions: HabitVersion[];
  pauseIntervals: PauseInterval[];
  dayRecords: DayRecord[];
  categories: Category[];
  achievements: Achievement[];
  settings: Settings;
  insightReports: InsightReport[];
  backupSnapshots: BackupSnapshot[];
}

export const repository = {
  async loadAll(): Promise<AppDataBundle> {
    if (dbHealth.storageMode === 'memory') {
      return {
        ...memoryStore,
        habits: [...memoryStore.habits].sort((a, b) => a.sortOrder - b.sortOrder),
        categories: [...memoryStore.categories].sort(
          (a, b) => a.sortOrder - b.sortOrder
        ),
      };
    }

    const [
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      categories,
      achievements,
      settingsRow,
      insightReports,
      backupSnapshots,
    ] = await Promise.all([
      db.habits.orderBy('sortOrder').toArray(),
      db.habitVersions.toArray(),
      db.pauseIntervals.toArray(),
      db.dayRecords.toArray(),
      db.categories.orderBy('sortOrder').toArray(),
      db.achievements.toArray(),
      db.settings.get('user-settings'),
      db.insightReports.toArray(),
      db.backupSnapshots.orderBy('createdAt').reverse().toArray(),
    ]);

    return {
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      categories,
      achievements,
      settings: settingsRow ?? createDefaultSettings(),
      insightReports,
      backupSnapshots,
    };
  },

  async updateSettings(patch: Partial<Settings>): Promise<Settings> {
    const now = new Date().toISOString();
    if (dbHealth.storageMode === 'memory') {
      memoryStore.settings = {
        ...memoryStore.settings,
        ...patch,
        id: 'user-settings',
        updatedAt: now,
      };
      return memoryStore.settings;
    }

    const current = (await db.settings.get('user-settings')) ?? createDefaultSettings();
    const updated: Settings = {
      ...current,
      ...patch,
      id: 'user-settings',
      updatedAt: now,
    };
    await db.settings.put(updated);
    return updated;
  },

  async createHabit(input: {
    name: string;
    description: string;
    categoryId: string;
    categoryName: string;
    schedule: HabitSchedule;
    targetPerDay: number;
    startDate: DayKey;
    reminder: Habit['reminder'];
    icon?: string;
    colorToken?: string;
  }): Promise<Habit> {
    const now = new Date().toISOString();
    const existingHabits =
      dbHealth.storageMode === 'memory'
        ? memoryStore.habits
        : await db.habits.toArray();
    const maxSort = existingHabits.reduce(
      (max, h) => Math.max(max, h.sortOrder),
      -1
    );

    const habit: Habit = {
      id: generateId(),
      name: input.name.trim(),
      description: input.description.trim(),
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      icon: input.icon,
      colorToken: input.colorToken,
      schedule: input.schedule,
      targetPerDay: Math.max(1, input.targetPerDay),
      startDate: input.startDate,
      endDate: null,
      status: 'active',
      sortOrder: maxSort + 1,
      reminder: input.reminder,
      createdAt: now,
      updatedAt: now,
    };

    const initialVersion: HabitVersion = {
      id: generateId(),
      habitId: habit.id,
      validFrom: habit.startDate,
      name: habit.name,
      categoryName: habit.categoryName,
      schedule: habit.schedule,
      targetPerDay: habit.targetPerDay,
      startDate: habit.startDate,
      createdAt: now,
      updatedAt: now,
    };

    if (dbHealth.storageMode === 'memory') {
      memoryStore.habits.push(habit);
      memoryStore.habitVersions.push(initialVersion);
      return habit;
    }

    await db.transaction('rw', db.habits, db.habitVersions, async () => {
      await db.habits.put(habit);
      await db.habitVersions.put(initialVersion);
    });
    return habit;
  },

  async updateHabit(
    habitId: string,
    patch: {
      name: string;
      description: string;
      categoryId: string;
      categoryName: string;
      schedule: HabitSchedule;
      targetPerDay: number;
      startDate: DayKey;
      reminder: Habit['reminder'];
    },
    effectiveDayKey: DayKey
  ): Promise<void> {
    const now = new Date().toISOString();
    if (dbHealth.storageMode === 'memory') {
      const idx = memoryStore.habits.findIndex((h) => h.id === habitId);
      if (idx === -1) return;
      const existing = memoryStore.habits[idx];
      memoryStore.habits[idx] = {
        ...existing,
        ...patch,
        name: patch.name.trim(),
        description: patch.description.trim(),
        targetPerDay: Math.max(1, patch.targetPerDay),
        updatedAt: now,
      };
      // Replace same-day version or append new version so past days never mutate
      const existingSameDayIdx = memoryStore.habitVersions.findIndex(
        (v) => v.habitId === habitId && v.validFrom === effectiveDayKey
      );
      const version: HabitVersion = {
        id:
          existingSameDayIdx >= 0
            ? memoryStore.habitVersions[existingSameDayIdx].id
            : generateId(),
        habitId,
        validFrom: effectiveDayKey,
        name: patch.name.trim(),
        categoryName: patch.categoryName,
        schedule: patch.schedule,
        targetPerDay: Math.max(1, patch.targetPerDay),
        startDate: patch.startDate,
        createdAt:
          existingSameDayIdx >= 0
            ? memoryStore.habitVersions[existingSameDayIdx].createdAt
            : now,
        updatedAt: now,
      };
      if (existingSameDayIdx >= 0) {
        memoryStore.habitVersions[existingSameDayIdx] = version;
      } else {
        memoryStore.habitVersions.push(version);
      }
      return;
    }

    await db.transaction('rw', db.habits, db.habitVersions, async () => {
      const existing = await db.habits.get(habitId);
      if (!existing) return;

      const updated: Habit = {
        ...existing,
        ...patch,
        name: patch.name.trim(),
        description: patch.description.trim(),
        targetPerDay: Math.max(1, patch.targetPerDay),
        updatedAt: now,
      };
      await db.habits.put(updated);

      const sameDayVersions = await db.habitVersions
        .where('[habitId+validFrom]')
        .equals([habitId, effectiveDayKey])
        .toArray();

      const version: HabitVersion = {
        id: sameDayVersions[0]?.id ?? generateId(),
        habitId,
        validFrom: effectiveDayKey,
        name: updated.name,
        categoryName: updated.categoryName,
        schedule: updated.schedule,
        targetPerDay: updated.targetPerDay,
        startDate: updated.startDate,
        createdAt: sameDayVersions[0]?.createdAt ?? now,
        updatedAt: now,
      };
      await db.habitVersions.put(version);
    });
  },

  async reorderHabits(orderedHabitIds: string[]): Promise<void> {
    const now = new Date().toISOString();
    if (dbHealth.storageMode === 'memory') {
      orderedHabitIds.forEach((id, index) => {
        const h = memoryStore.habits.find((item) => item.id === id);
        if (h) {
          h.sortOrder = index;
          h.updatedAt = now;
        }
      });
      return;
    }

    await db.transaction('rw', db.habits, async () => {
      for (let i = 0; i < orderedHabitIds.length; i++) {
        await db.habits.update(orderedHabitIds[i], {
          sortOrder: i,
          updatedAt: now,
        });
      }
    });
  },

  async pauseHabit(
    habitId: string,
    fromDayKey: DayKey,
    toDayKey: DayKey | null
  ): Promise<void> {
    const now = new Date().toISOString();
    const interval: PauseInterval = {
      id: generateId(),
      habitId,
      from: fromDayKey,
      to: toDayKey,
      createdAt: now,
      updatedAt: now,
    };

    if (dbHealth.storageMode === 'memory') {
      const h = memoryStore.habits.find((item) => item.id === habitId);
      if (h) {
        h.status = 'paused';
        h.updatedAt = now;
      }
      memoryStore.pauseIntervals.push(interval);
      return;
    }

    await db.transaction('rw', db.habits, db.pauseIntervals, async () => {
      await db.habits.update(habitId, { status: 'paused', updatedAt: now });
      await db.pauseIntervals.put(interval);
    });
  },

  async resumeHabit(habitId: string, todayKey: DayKey): Promise<void> {
    const now = new Date().toISOString();
    const yesterdayKey = addDaysToKey(todayKey, -1);

    if (dbHealth.storageMode === 'memory') {
      const h = memoryStore.habits.find((item) => item.id === habitId);
      if (h) {
        h.status = 'active';
        h.updatedAt = now;
      }
      memoryStore.pauseIntervals = memoryStore.pauseIntervals
        .filter((p) => !(p.habitId === habitId && p.from >= todayKey))
        .map((p) => {
          if (p.habitId === habitId && (p.to === null || p.to >= todayKey)) {
            return { ...p, to: yesterdayKey, updatedAt: now };
          }
          return p;
        });
      return;
    }

    await db.transaction('rw', db.habits, db.pauseIntervals, async () => {
      await db.habits.update(habitId, { status: 'active', updatedAt: now });
      const intervals = await db.pauseIntervals
        .where('habitId')
        .equals(habitId)
        .toArray();
      for (const p of intervals) {
        if (p.from >= todayKey) {
          await db.pauseIntervals.delete(p.id);
        } else if (p.to === null || p.to >= todayKey) {
          await db.pauseIntervals.update(p.id, {
            to: yesterdayKey,
            updatedAt: now,
          });
        }
      }
    });
  },

  async archiveHabit(habitId: string, todayKey: DayKey): Promise<void> {
    const now = new Date().toISOString();
    const endDate = addDaysToKey(todayKey, -1);
    if (dbHealth.storageMode === 'memory') {
      const h = memoryStore.habits.find((item) => item.id === habitId);
      if (h) {
        h.status = 'archived';
        h.endDate = endDate;
        h.updatedAt = now;
      }
      return;
    }
    await db.habits.update(habitId, {
      status: 'archived',
      endDate,
      updatedAt: now,
    });
  },

  async unarchiveHabit(habitId: string): Promise<void> {
    const now = new Date().toISOString();
    if (dbHealth.storageMode === 'memory') {
      const h = memoryStore.habits.find((item) => item.id === habitId);
      if (h) {
        h.status = 'active';
        h.endDate = null;
        h.updatedAt = now;
      }
      return;
    }
    await db.habits.update(habitId, {
      status: 'active',
      endDate: null,
      updatedAt: now,
    });
  },

  async deleteHabit(
    habitId: string,
    mode: 'keep-history' | 'wipe-records',
    todayKey: DayKey
  ): Promise<void> {
    const now = new Date().toISOString();
    const yesterdayKey = addDaysToKey(todayKey, -1);

    if (mode === 'keep-history') {
      // Soft delete: keep all DayRecords, versions & pauseIntervals; endDate = yesterday (or today if completed today)
      if (dbHealth.storageMode === 'memory') {
        const h = memoryStore.habits.find((item) => item.id === habitId);
        if (h) {
          const hadToday = memoryStore.dayRecords.some(
            (r) =>
              r.habitId === habitId &&
              r.date === todayKey &&
              r.status === 'completed'
          );
          h.status = 'deleted';
          h.endDate = hadToday ? todayKey : yesterdayKey;
          h.updatedAt = now;
        }
        return;
      }

      await db.transaction('rw', db.habits, db.dayRecords, async () => {
        const todayRec = await db.dayRecords
          .where('[habitId+date]')
          .equals([habitId, todayKey])
          .first();
        const endDate =
          todayRec?.status === 'completed' ? todayKey : yesterdayKey;
        await db.habits.update(habitId, {
          status: 'deleted',
          endDate,
          updatedAt: now,
        });
      });
      return;
    }

    // Wipe records completely
    if (dbHealth.storageMode === 'memory') {
      memoryStore.habits = memoryStore.habits.filter((h) => h.id !== habitId);
      memoryStore.habitVersions = memoryStore.habitVersions.filter(
        (v) => v.habitId !== habitId
      );
      memoryStore.pauseIntervals = memoryStore.pauseIntervals.filter(
        (p) => p.habitId !== habitId
      );
      memoryStore.dayRecords = memoryStore.dayRecords.filter(
        (r) => r.habitId !== habitId
      );
      return;
    }

    await db.transaction(
      'rw',
      db.habits,
      db.habitVersions,
      db.pauseIntervals,
      db.dayRecords,
      async () => {
        await db.habits.delete(habitId);
        await db.habitVersions.where('habitId').equals(habitId).delete();
        await db.pauseIntervals.where('habitId').equals(habitId).delete();
        await db.dayRecords.where('habitId').equals(habitId).delete();
      }
    );
  },

  async upsertDayRecord(input: {
    habit: Habit;
    versions: HabitVersion[];
    pauseIntervals: PauseInterval[];
    date: DayKey;
    status: DayRecordStatus;
    count: number;
    note?: string;
    edited?: boolean;
  }): Promise<DayRecord> {
    const now = new Date().toISOString();
    const eff = resolveHabitVersionForDate(
      input.habit,
      input.versions,
      input.date
    );
    const scheduled = isScheduled(
      input.habit,
      input.versions,
      input.pauseIntervals,
      input.date
    );

    if (dbHealth.storageMode === 'memory') {
      const idx = memoryStore.dayRecords.findIndex(
        (r) => r.habitId === input.habit.id && r.date === input.date
      );
      const existing = idx >= 0 ? memoryStore.dayRecords[idx] : undefined;
      const record: DayRecord = {
        id: existing?.id ?? generateId(),
        habitId: input.habit.id,
        date: input.date,
        status: input.status,
        count: Math.max(0, input.count),
        completedAt:
          input.status === 'completed'
            ? existing?.completedAt ?? now
            : null,
        note: input.note !== undefined ? input.note : existing?.note ?? '',
        edited: input.edited ?? existing?.edited ?? false,
        snapshot: existing?.snapshot ?? {
          name: eff.name,
          categoryName: eff.categoryName,
          scheduled,
          target: eff.targetPerDay,
        },
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      if (idx >= 0) memoryStore.dayRecords[idx] = record;
      else memoryStore.dayRecords.push(record);
      return record;
    }

    let saved!: DayRecord;
    await db.transaction('rw', db.dayRecords, async () => {
      const existing = await db.dayRecords
        .where('[habitId+date]')
        .equals([input.habit.id, input.date])
        .first();

      saved = {
        id: existing?.id ?? generateId(),
        habitId: input.habit.id,
        date: input.date,
        status: input.status,
        count: Math.max(0, input.count),
        completedAt:
          input.status === 'completed'
            ? existing?.completedAt ?? now
            : null,
        note: input.note !== undefined ? input.note : existing?.note ?? '',
        edited: input.edited ?? existing?.edited ?? false,
        snapshot: existing?.snapshot ?? {
          name: eff.name,
          categoryName: eff.categoryName,
          scheduled,
          target: eff.targetPerDay,
        },
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await db.dayRecords.put(saved);
    });
    return saved;
  },

  async createCategory(name: string, icon = 'Tag'): Promise<Category> {
    const now = new Date().toISOString();
    const existing =
      dbHealth.storageMode === 'memory'
        ? memoryStore.categories
        : await db.categories.toArray();
    const maxSort = existing.reduce((m, c) => Math.max(m, c.sortOrder), 0);

    const cat: Category = {
      id: generateId(),
      name: name.trim(),
      icon,
      isDefault: false,
      sortOrder: maxSort + 1,
      createdAt: now,
      updatedAt: now,
    };

    if (dbHealth.storageMode === 'memory') {
      memoryStore.categories.push(cat);
      return cat;
    }
    await db.categories.put(cat);
    return cat;
  },

  async renameCategory(categoryId: string, newName: string): Promise<void> {
    const now = new Date().toISOString();
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (dbHealth.storageMode === 'memory') {
      const cat = memoryStore.categories.find((c) => c.id === categoryId);
      if (cat) {
        cat.name = trimmed;
        cat.updatedAt = now;
      }
      for (const h of memoryStore.habits) {
        if (h.categoryId === categoryId) {
          h.categoryName = trimmed;
          h.updatedAt = now;
        }
      }
      return;
    }

    await db.transaction('rw', db.categories, db.habits, async () => {
      await db.categories.update(categoryId, { name: trimmed, updatedAt: now });
      const affected = await db.habits
        .where('categoryId')
        .equals(categoryId)
        .toArray();
      for (const h of affected) {
        await db.habits.update(h.id, { categoryName: trimmed, updatedAt: now });
      }
    });
  },

  async deleteCategoryAndReassign(
    categoryId: string,
    targetCategoryId: string
  ): Promise<void> {
    const now = new Date().toISOString();
    if (dbHealth.storageMode === 'memory') {
      const target = memoryStore.categories.find((c) => c.id === targetCategoryId);
      if (!target) return;
      for (const h of memoryStore.habits) {
        if (h.categoryId === categoryId) {
          h.categoryId = target.id;
          h.categoryName = target.name;
          h.updatedAt = now;
        }
      }
      memoryStore.categories = memoryStore.categories.filter(
        (c) => c.id !== categoryId
      );
      return;
    }

    await db.transaction('rw', db.categories, db.habits, async () => {
      const target = await db.categories.get(targetCategoryId);
      if (!target) return;
      const affected = await db.habits
        .where('categoryId')
        .equals(categoryId)
        .toArray();
      for (const h of affected) {
        await db.habits.update(h.id, {
          categoryId: target.id,
          categoryName: target.name,
          updatedAt: now,
        });
      }
      await db.categories.delete(categoryId);
    });
  },

  async saveAchievements(newAchievements: Achievement[]): Promise<void> {
    if (newAchievements.length === 0) return;
    if (dbHealth.storageMode === 'memory') {
      for (const a of newAchievements) {
        if (!memoryStore.achievements.some((x) => x.key === a.key)) {
          memoryStore.achievements.push(a);
        }
      }
      return;
    }
    await db.achievements.bulkPut(newAchievements);
  },

  async saveInsightReport(report: InsightReport): Promise<void> {
    if (dbHealth.storageMode === 'memory') {
      const idx = memoryStore.insightReports.findIndex(
        (r) => r.periodKey === report.periodKey
      );
      if (idx >= 0) memoryStore.insightReports[idx] = report;
      else memoryStore.insightReports.unshift(report);
      return;
    }
    await db.insightReports.put(report);
  },

  async ensureDailySnapshot(todayKey: DayKey): Promise<void> {
    const bundle = await this.loadAll();
    const existsToday = bundle.backupSnapshots.some((s) => s.dayKey === todayKey);
    if (existsToday || bundle.habits.length === 0) return;

    const payload = serializeBackupPayload(bundle);
    const snapshot: BackupSnapshot = {
      id: `snap_${todayKey}_${Date.now()}`,
      dayKey: todayKey,
      createdAt: new Date().toISOString(),
      payloadJson: JSON.stringify(payload),
      habitCount: bundle.habits.length,
      recordCount: bundle.dayRecords.length,
    };

    if (dbHealth.storageMode === 'memory') {
      memoryStore.backupSnapshots.unshift(snapshot);
      memoryStore.backupSnapshots = memoryStore.backupSnapshots.slice(0, 7);
      return;
    }

    await db.transaction('rw', db.backupSnapshots, async () => {
      await db.backupSnapshots.put(snapshot);
      const all = await db.backupSnapshots
        .orderBy('createdAt')
        .reverse()
        .toArray();
      if (all.length > 7) {
        const toRemove = all.slice(7).map((s) => s.id);
        await db.backupSnapshots.bulkDelete(toRemove);
      }
    });
  },

  async createSafetySnapshot(labelKey: string): Promise<void> {
    const bundle = await this.loadAll();
    const payload = serializeBackupPayload(bundle);
    const snapshot: BackupSnapshot = {
      id: `safety_${Date.now()}`,
      dayKey: labelKey,
      createdAt: new Date().toISOString(),
      payloadJson: JSON.stringify(payload),
      habitCount: bundle.habits.length,
      recordCount: bundle.dayRecords.length,
    };
    if (dbHealth.storageMode === 'memory') {
      memoryStore.backupSnapshots.unshift(snapshot);
      memoryStore.backupSnapshots = memoryStore.backupSnapshots.slice(0, 7);
      return;
    }
    await db.backupSnapshots.put(snapshot);
    const all = await db.backupSnapshots.orderBy('createdAt').reverse().toArray();
    if (all.length > 7) {
      await db.backupSnapshots.bulkDelete(all.slice(7).map((s) => s.id));
    }
  },

  async importBackup(
    payload: BecomingBackupPayload,
    mode: 'merge' | 'replace',
    todayKey: DayKey
  ): Promise<void> {
    // Safety backup before mutating
    await this.createSafetySnapshot(todayKey);

    if (dbHealth.storageMode === 'memory') {
      if (mode === 'replace') {
        memoryStore.categories = payload.categories;
        memoryStore.habits = payload.habits;
        memoryStore.habitVersions = payload.habitVersions;
        memoryStore.pauseIntervals = payload.pauseIntervals;
        memoryStore.dayRecords = payload.dayRecords;
        memoryStore.achievements = payload.achievements;
        if (payload.settings) {
          memoryStore.settings = {
            ...createDefaultSettings(),
            ...payload.settings,
            id: 'user-settings',
          };
        }
      } else {
        const mergeById = <T extends { id: string }>(dest: T[], src: T[]) => {
          const map = new Map(dest.map((x) => [x.id, x]));
          for (const item of src) map.set(item.id, item);
          return Array.from(map.values());
        };
        memoryStore.categories = mergeById(
          memoryStore.categories,
          payload.categories
        );
        memoryStore.habits = mergeById(memoryStore.habits, payload.habits);
        memoryStore.habitVersions = mergeById(
          memoryStore.habitVersions,
          payload.habitVersions
        );
        memoryStore.pauseIntervals = mergeById(
          memoryStore.pauseIntervals,
          payload.pauseIntervals
        );
        memoryStore.dayRecords = mergeById(
          memoryStore.dayRecords,
          payload.dayRecords
        );
        memoryStore.achievements = mergeById(
          memoryStore.achievements,
          payload.achievements
        );
      }
      return;
    }

    await db.transaction(
      'rw',
      [
        db.categories,
        db.habits,
        db.habitVersions,
        db.pauseIntervals,
        db.dayRecords,
        db.achievements,
        db.settings,
      ],
      async () => {
        if (mode === 'replace') {
          await Promise.all([
            db.categories.clear(),
            db.habits.clear(),
            db.habitVersions.clear(),
            db.pauseIntervals.clear(),
            db.dayRecords.clear(),
            db.achievements.clear(),
          ]);
        }

        if (payload.categories.length > 0) {
          await db.categories.bulkPut(payload.categories);
        }
        if (payload.habits.length > 0) {
          await db.habits.bulkPut(payload.habits);
        }
        if (payload.habitVersions.length > 0) {
          await db.habitVersions.bulkPut(payload.habitVersions);
        }
        if (payload.pauseIntervals.length > 0) {
          await db.pauseIntervals.bulkPut(payload.pauseIntervals);
        }
        if (payload.dayRecords.length > 0) {
          await db.dayRecords.bulkPut(payload.dayRecords);
        }
        if (payload.achievements.length > 0) {
          for (const a of payload.achievements) {
            const existing = await db.achievements.where('key').equals(a.key).first();
            if (!existing) await db.achievements.put(a);
          }
        }
        if (mode === 'replace' && payload.settings) {
          await db.settings.put({
            ...createDefaultSettings(),
            ...payload.settings,
            id: 'user-settings',
          });
        }
      }
    );
  },

  async clearAllData(): Promise<void> {
    const now = new Date().toISOString();
    const defaults = DEFAULT_CATEGORIES.map((c) => ({
      ...c,
      createdAt: now,
      updatedAt: now,
    }));
    const freshSettings = {
      ...createDefaultSettings(),
      onboardingDone: true,
    };

    if (dbHealth.storageMode === 'memory') {
      memoryStore.habits = [];
      memoryStore.habitVersions = [];
      memoryStore.pauseIntervals = [];
      memoryStore.dayRecords = [];
      memoryStore.achievements = [];
      memoryStore.insightReports = [];
      memoryStore.categories = defaults;
      memoryStore.settings = freshSettings;
      return;
    }

    await db.transaction(
      'rw',
      [
        db.habits,
        db.habitVersions,
        db.pauseIntervals,
        db.dayRecords,
        db.achievements,
        db.insightReports,
        db.categories,
        db.settings,
      ],
      async () => {
        await Promise.all([
          db.habits.clear(),
          db.habitVersions.clear(),
          db.pauseIntervals.clear(),
          db.dayRecords.clear(),
          db.achievements.clear(),
          db.insightReports.clear(),
          db.categories.clear(),
        ]);
        await db.categories.bulkPut(defaults);
        await db.settings.put(freshSettings);
      }
    );
  },

  async loadDemoData(timezone: string, rolloverHour: number): Promise<void> {
    const todayKey = getTodayKey(timezone, rolloverHour);
    const now = new Date().toISOString();
    const start40 = addDaysToKey(todayKey, -38);

    const demoHabits: Habit[] = [
      {
        id: 'demo-habit-1',
        name: 'Morning Hydration',
        description: '8 glasses of water spread across the day.',
        categoryId: 'cat-health',
        categoryName: 'Health',
        schedule: { type: 'daily' },
        targetPerDay: 8,
        startDate: start40,
        endDate: null,
        status: 'active',
        sortOrder: 0,
        reminder: { enabled: false, time: '08:00', days: [0, 1, 2, 3, 4, 5, 6] },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'demo-habit-2',
        name: '20-Minute Quiet Reading',
        description: 'Read non-fiction or literature without screens.',
        categoryId: 'cat-education',
        categoryName: 'Education',
        schedule: { type: 'daily' },
        targetPerDay: 1,
        startDate: start40,
        endDate: null,
        status: 'active',
        sortOrder: 1,
        reminder: { enabled: false, time: '21:00', days: [0, 1, 2, 3, 4, 5, 6] },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'demo-habit-3',
        name: 'Strength & Mobility',
        description: 'Focused 35-minute resistance or mobility session.',
        categoryId: 'cat-fitness',
        categoryName: 'Fitness',
        schedule: { type: 'weekdays', weekdays: [1, 3, 5] },
        targetPerDay: 1,
        startDate: start40,
        endDate: null,
        status: 'active',
        sortOrder: 2,
        reminder: { enabled: false, time: '07:30', days: [1, 3, 5] },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'demo-habit-4',
        name: 'Breathwork & Stillness',
        description: '10 minutes of nasal breathing before midday.',
        categoryId: 'cat-mindfulness',
        categoryName: 'Mindfulness',
        schedule: { type: 'daily' },
        targetPerDay: 1,
        startDate: start40,
        endDate: null,
        status: 'active',
        sortOrder: 3,
        reminder: { enabled: false, time: '12:00', days: [0, 1, 2, 3, 4, 5, 6] },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'demo-habit-5',
        name: 'Deep Work Block',
        description: '90 minutes uninterrupted on primary craft.',
        categoryId: 'cat-productivity',
        categoryName: 'Productivity',
        schedule: { type: 'times_per_week', timesPerWeek: 4 },
        targetPerDay: 1,
        startDate: start40,
        endDate: null,
        status: 'active',
        sortOrder: 4,
        reminder: { enabled: false, time: '09:30', days: [1, 2, 3, 4, 5] },
        createdAt: now,
        updatedAt: now,
      },
    ];

    const demoVersions: HabitVersion[] = demoHabits.map((h) => ({
      id: `demo-ver-${h.id}`,
      habitId: h.id,
      validFrom: h.startDate,
      name: h.name,
      categoryName: h.categoryName,
      schedule: h.schedule,
      targetPerDay: h.targetPerDay,
      startDate: h.startDate,
      createdAt: now,
      updatedAt: now,
    }));

    const demoRecords: DayRecord[] = [];
    // Generate deterministic realistic past 38 days up to yesterday (leave today open or 1 done)
    for (let offset = -38; offset <= -1; offset++) {
      const d = addDaysToKey(todayKey, offset);
      const dayIndex = offset + 38;
      for (const h of demoHabits) {
        const scheduled = isScheduled(h, demoVersions, [], d);
        if (!scheduled) continue;
        // Deterministic completion pattern
        const hash = (dayIndex * 31 + h.sortOrder * 17) % 10;
        const done =
          h.sortOrder === 0
            ? hash !== 2 // ~90%
            : h.sortOrder === 1
              ? hash !== 3 && hash !== 7 // ~80%
              : h.sortOrder === 2
                ? hash < 8 // ~80%
                : h.sortOrder === 3
                  ? hash < 7 // ~70%
                  : dayIndex % 2 === 0; // ~50%

        if (done) {
          const hour = h.sortOrder === 0 ? 8 : h.sortOrder === 1 ? 21 : h.sortOrder === 2 ? 7 : 12;
          const completedDate = new Date(`${d}T${String(hour).padStart(2, '0')}:20:00Z`).toISOString();
          demoRecords.push({
            id: `demo-rec-${h.id}-${d}`,
            habitId: h.id,
            date: d,
            status: 'completed',
            count: h.targetPerDay,
            completedAt: completedDate,
            note: '',
            edited: false,
            snapshot: {
              name: h.name,
              categoryName: h.categoryName,
              scheduled: true,
              target: h.targetPerDay,
            },
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }

    if (dbHealth.storageMode === 'memory') {
      memoryStore.habits = demoHabits;
      memoryStore.habitVersions = demoVersions;
      memoryStore.pauseIntervals = [];
      memoryStore.dayRecords = demoRecords;
      return;
    }

    await db.transaction(
      'rw',
      [db.habits, db.habitVersions, db.pauseIntervals, db.dayRecords],
      async () => {
        await db.habits.bulkPut(demoHabits);
        await db.habitVersions.bulkPut(demoVersions);
        await db.dayRecords.bulkPut(demoRecords);
      }
    );
  },

  async removeDemoData(): Promise<void> {
    if (dbHealth.storageMode === 'memory') {
      memoryStore.habits = memoryStore.habits.filter(
        (h) => !h.id.startsWith('demo-')
      );
      memoryStore.habitVersions = memoryStore.habitVersions.filter(
        (v) => !v.id.startsWith('demo-')
      );
      memoryStore.dayRecords = memoryStore.dayRecords.filter(
        (r) => !r.id.startsWith('demo-')
      );
      return;
    }

    await db.transaction(
      'rw',
      [db.habits, db.habitVersions, db.dayRecords],
      async () => {
        const habits = await db.habits.toArray();
        const demoHabitIds = habits
          .filter((h) => h.id.startsWith('demo-'))
          .map((h) => h.id);
        await db.habits.bulkDelete(demoHabitIds);

        const versions = await db.habitVersions.toArray();
        await db.habitVersions.bulkDelete(
          versions.filter((v) => v.id.startsWith('demo-')).map((v) => v.id)
        );

        const recs = await db.dayRecords.toArray();
        await db.dayRecords.bulkDelete(
          recs.filter((r) => r.id.startsWith('demo-')).map((r) => r.id)
        );
      }
    );
  },
};
