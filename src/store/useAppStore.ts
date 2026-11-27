import { create } from 'zustand';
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
} from '../types';
import { getTodayKey } from '../lib/dates';
import { createDefaultSettings, dbHealth, initializeDatabase } from '../lib/db';
import { repository } from '../lib/db/repository';
import { evaluateAchievements } from '../lib/achievements';
import { resolveHabitVersionForDate } from '../lib/schedule';
import { triggerHaptic } from '../hooks/useHaptics';
import { scheduleActiveReminders } from '../lib/notifications';

export type AppRoute =
  | 'home'
  | 'history'
  | 'analytics'
  | 'coach'
  | 'settings'
  | 'achievements';

export interface UndoToastState {
  id: string;
  message: string;
  canUndo: boolean;
  undoAction?: () => Promise<void>;
}

interface AppState {
  initialized: boolean;
  loading: boolean;
  storageWarning: string | null;
  error: string | null;

  route: AppRoute;
  todayKey: DayKey;

  habits: Habit[];
  habitVersions: HabitVersion[];
  pauseIntervals: PauseInterval[];
  dayRecords: DayRecord[];
  categories: Category[];
  achievements: Achievement[];
  settings: Settings;
  insightReports: InsightReport[];
  backupSnapshots: BackupSnapshot[];

  toast: UndoToastState | null;
  pendingAchievement: Achievement | null;

  setRoute: (route: AppRoute, pushHistory?: boolean) => void;
  init: (autostart?: boolean) => Promise<void>;
  refreshData: () => Promise<void>;
  refreshTodayKey: () => void;
  dismissToast: () => void;
  dismissAchievementDialog: () => void;

  updateSettings: (patch: Partial<Settings>) => Promise<void>;

  createHabit: (input: {
    name: string;
    description: string;
    categoryId: string;
    schedule: HabitSchedule;
    targetPerDay: number;
    startDate: DayKey;
    reminder: Habit['reminder'];
  }) => Promise<Habit>;

  updateHabit: (
    habitId: string,
    patch: {
      name: string;
      description: string;
      categoryId: string;
      schedule: HabitSchedule;
      targetPerDay: number;
      startDate: DayKey;
      reminder: Habit['reminder'];
    }
  ) => Promise<void>;

  reorderHabits: (orderedIds: string[]) => Promise<void>;
  pauseHabit: (habitId: string, toDayKey: DayKey | null) => Promise<void>;
  resumeHabit: (habitId: string) => Promise<void>;
  archiveHabit: (habitId: string) => Promise<void>;
  unarchiveHabit: (habitId: string) => Promise<void>;
  deleteHabit: (
    habitId: string,
    mode: 'keep-history' | 'wipe-records'
  ) => Promise<void>;

  toggleHabitForDay: (habitId: string, dayKey?: DayKey) => Promise<{
    completedNow: boolean;
    allDoneToday: boolean;
  }>;
  stepHabitCountForDay: (
    habitId: string,
    delta: 1 | -1,
    dayKey?: DayKey
  ) => Promise<{ completedNow: boolean }>;
  skipHabitForDay: (habitId: string, dayKey?: DayKey) => Promise<void>;
  updateDayRecord: (
    habitId: string,
    dayKey: DayKey,
    status: DayRecordStatus,
    count: number,
    note: string,
    edited: boolean
  ) => Promise<void>;

  createCategory: (name: string) => Promise<Category>;
  renameCategory: (categoryId: string, newName: string) => Promise<void>;
  deleteCategory: (
    categoryId: string,
    reassignToCategoryId: string
  ) => Promise<void>;

  saveInsightReport: (report: InsightReport) => Promise<void>;
  importBackup: (
    payload: BecomingBackupPayload,
    mode: 'merge' | 'replace'
  ) => Promise<void>;
  loadDemoData: () => Promise<void>;
  removeDemoData: () => Promise<void>;
  clearAllData: () => Promise<void>;
  showMessageToast: (message: string) => void;
}

export function routeToPath(route: AppRoute): string {
  return route === 'home' ? '/' : `/${route}`;
}

export function pathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/^\//, '').split('/')[0].toLowerCase();
  if (
    clean === 'history' ||
    clean === 'analytics' ||
    clean === 'coach' ||
    clean === 'settings' ||
    clean === 'achievements'
  ) {
    return clean;
  }
  return 'home';
}

let toastTimer: number | null = null;

export const useAppStore = create<AppState>((set, get) => {
  const syncAfterWrite = async (quietAchievements = false) => {
    const bundle = await repository.loadAll();
    const todayKey = getTodayKey(
      bundle.settings.timezone,
      bundle.settings.rolloverHour
    );

    const { newlyUnlocked } = evaluateAchievements(
      todayKey,
      bundle.habits,
      bundle.habitVersions,
      bundle.pauseIntervals,
      bundle.dayRecords,
      bundle.achievements,
      bundle.settings
    );

    if (newlyUnlocked.length > 0) {
      await repository.saveAchievements(newlyUnlocked);
      bundle.achievements = [...bundle.achievements, ...newlyUnlocked];
      if (!quietAchievements) {
        triggerHaptic(bundle.settings.hapticsEnabled, 'milestone');
      }
    }

    const completedToday = new Set(
      bundle.dayRecords
        .filter((r) => r.date === todayKey && r.status === 'completed')
        .map((r) => r.habitId)
    );
    scheduleActiveReminders({
      habits: bundle.habits,
      settings: bundle.settings,
      todayKey,
      completedHabitIdsToday: completedToday,
    });

    set((state) => ({
      ...bundle,
      todayKey,
      pendingAchievement: quietAchievements
        ? state.pendingAchievement
        : newlyUnlocked[0] ?? state.pendingAchievement,
    }));
  };

  const setToastWithTimeout = (toast: UndoToastState) => {
    if (toastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(toastTimer);
    }
    set({ toast });
    if (typeof window !== 'undefined') {
      toastTimer = window.setTimeout(() => {
        set({ toast: null });
      }, 5000);
    }
  };

  return {
    initialized: false,
    loading: true,
    storageWarning: null,
    error: null,
    route:
      typeof window !== 'undefined'
        ? pathToRoute(window.location.pathname)
        : 'home',
    todayKey: getTodayKey('UTC', 0),

    habits: [],
    habitVersions: [],
    pauseIntervals: [],
    dayRecords: [],
    categories: [],
    achievements: [],
    settings: createDefaultSettings(),
    insightReports: [],
    backupSnapshots: [],
    toast: null,
    pendingAchievement: null,

    setRoute: (route, pushHistory = true) => {
      set({ route });
      if (pushHistory && typeof window !== 'undefined') {
        const target = routeToPath(route);
        if (window.location.pathname !== target) {
          window.history.pushState({ route }, '', target + window.location.search);
        }
      }
    },

    init: async (autostart = false) => {
      set({ loading: true, error: null });
      try {
        const health = await initializeDatabase();
        const bundle = await repository.loadAll();

        if (autostart && !bundle.settings.onboardingDone) {
          bundle.settings = await repository.updateSettings({
            onboardingDone: true,
          });
        }

        const todayKey = getTodayKey(
          bundle.settings.timezone,
          bundle.settings.rolloverHour
        );

        await repository.ensureDailySnapshot(todayKey);
        const refreshedBundle = await repository.loadAll();

        const { newlyUnlocked } = evaluateAchievements(
          todayKey,
          refreshedBundle.habits,
          refreshedBundle.habitVersions,
          refreshedBundle.pauseIntervals,
          refreshedBundle.dayRecords,
          refreshedBundle.achievements,
          refreshedBundle.settings
        );
        if (newlyUnlocked.length > 0) {
          await repository.saveAchievements(newlyUnlocked);
          refreshedBundle.achievements = [
            ...refreshedBundle.achievements,
            ...newlyUnlocked,
          ];
        }

        const completedToday = new Set(
          refreshedBundle.dayRecords
            .filter((r) => r.date === todayKey && r.status === 'completed')
            .map((r) => r.habitId)
        );
        scheduleActiveReminders({
          habits: refreshedBundle.habits,
          settings: refreshedBundle.settings,
          todayKey,
          completedHabitIdsToday: completedToday,
        });

        set({
          ...refreshedBundle,
          todayKey,
          initialized: true,
          loading: false,
          storageWarning:
            health.storageMode === 'memory' ? dbHealth.errorMessage : null,
        });
      } catch (err) {
        set({
          loading: false,
          initialized: true,
          error:
            err instanceof Error
              ? err.message
              : 'Failed to load your habit workspace.',
        });
      }
    },

    refreshData: async () => {
      await syncAfterWrite();
    },

    refreshTodayKey: () => {
      const { settings, todayKey } = get();
      const next = getTodayKey(settings.timezone, settings.rolloverHour);
      if (next !== todayKey) {
        set({ todayKey: next });
        void repository.ensureDailySnapshot(next).then(() => syncAfterWrite());
      }
    },

    dismissToast: () => {
      if (toastTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(toastTimer);
      }
      set({ toast: null });
    },

    dismissAchievementDialog: () => set({ pendingAchievement: null }),

    showMessageToast: (message) => {
      setToastWithTimeout({
        id: String(Date.now()),
        message,
        canUndo: false,
      });
    },

    updateSettings: async (patch) => {
      const updated = await repository.updateSettings(patch);
      const nextToday = getTodayKey(updated.timezone, updated.rolloverHour);
      set({ settings: updated, todayKey: nextToday });
      const { habits, dayRecords } = get();
      const completedToday = new Set(
        dayRecords
          .filter((r) => r.date === nextToday && r.status === 'completed')
          .map((r) => r.habitId)
      );
      scheduleActiveReminders({
        habits,
        settings: updated,
        todayKey: nextToday,
        completedHabitIdsToday: completedToday,
      });
    },

    createHabit: async (input) => {
      const cat = get().categories.find((c) => c.id === input.categoryId);
      const habit = await repository.createHabit({
        ...input,
        categoryName: cat?.name ?? 'Personal development',
      });
      await syncAfterWrite();
      return habit;
    },

    updateHabit: async (habitId, patch) => {
      const cat = get().categories.find((c) => c.id === patch.categoryId);
      await repository.updateHabit(
        habitId,
        {
          ...patch,
          categoryName: cat?.name ?? 'Personal development',
        },
        get().todayKey
      );
      await syncAfterWrite();
    },

    reorderHabits: async (orderedIds) => {
      await repository.reorderHabits(orderedIds);
      await syncAfterWrite();
    },

    pauseHabit: async (habitId, toDayKey) => {
      await repository.pauseHabit(habitId, get().todayKey, toDayKey);
      await syncAfterWrite();
      setToastWithTimeout({
        id: String(Date.now()),
        message: 'Habit paused. Past records remain unchanged.',
        canUndo: false,
      });
    },

    resumeHabit: async (habitId) => {
      await repository.resumeHabit(habitId, get().todayKey);
      await syncAfterWrite();
      setToastWithTimeout({
        id: String(Date.now()),
        message: 'Habit resumed.',
        canUndo: false,
      });
    },

    archiveHabit: async (habitId) => {
      await repository.archiveHabit(habitId, get().todayKey);
      await syncAfterWrite();
    },

    unarchiveHabit: async (habitId) => {
      await repository.unarchiveHabit(habitId);
      await syncAfterWrite();
    },

    deleteHabit: async (habitId, mode) => {
      await repository.deleteHabit(habitId, mode, get().todayKey);
      await syncAfterWrite();
      setToastWithTimeout({
        id: String(Date.now()),
        message:
          mode === 'keep-history'
            ? 'Habit removed. Past history preserved.'
            : 'Habit and all records permanently removed.',
        canUndo: false,
      });
    },

    toggleHabitForDay: async (habitId, dayKeyArg) => {
      const state = get();
      const dayKey = dayKeyArg ?? state.todayKey;
      const habit = state.habits.find((h) => h.id === habitId);
      if (!habit) return { completedNow: false, allDoneToday: false };

      const existing = state.dayRecords.find(
        (r) => r.habitId === habitId && r.date === dayKey
      );
      const eff = resolveHabitVersionForDate(habit, state.habitVersions, dayKey);
      const target = Math.max(1, eff.targetPerDay);
      const prevStatus: DayRecordStatus = existing?.status ?? 'none';
      const prevCount = existing?.count ?? 0;

      const isCurrentlyCompleted = prevStatus === 'completed';
      const nextStatus: DayRecordStatus = isCurrentlyCompleted
        ? 'none'
        : 'completed';
      const nextCount = isCurrentlyCompleted ? 0 : target;

      await repository.upsertDayRecord({
        habit,
        versions: state.habitVersions,
        pauseIntervals: state.pauseIntervals,
        date: dayKey,
        status: nextStatus,
        count: nextCount,
        edited: dayKey < state.todayKey,
      });

      if (!isCurrentlyCompleted) {
        triggerHaptic(state.settings.hapticsEnabled, 'tick');
      }

      await syncAfterWrite();

      setToastWithTimeout({
        id: String(Date.now()),
        message: isCurrentlyCompleted
          ? `Marked "${habit.name}" not done`
          : `Completed "${habit.name}"`,
        canUndo: true,
        undoAction: async () => {
          await repository.upsertDayRecord({
            habit,
            versions: get().habitVersions,
            pauseIntervals: get().pauseIntervals,
            date: dayKey,
            status: prevStatus,
            count: prevCount,
            edited: dayKey < get().todayKey,
          });
          await syncAfterWrite();
        },
      });

      return {
        completedNow: !isCurrentlyCompleted,
        allDoneToday: false,
      };
    },

    stepHabitCountForDay: async (habitId, delta, dayKeyArg) => {
      const state = get();
      const dayKey = dayKeyArg ?? state.todayKey;
      const habit = state.habits.find((h) => h.id === habitId);
      if (!habit) return { completedNow: false };

      const existing = state.dayRecords.find(
        (r) => r.habitId === habitId && r.date === dayKey
      );
      const eff = resolveHabitVersionForDate(habit, state.habitVersions, dayKey);
      const target = Math.max(1, eff.targetPerDay);
      const nextCount = Math.max(0, (existing?.count ?? 0) + delta);
      const nextStatus: DayRecordStatus =
        nextCount >= target ? 'completed' : 'none';

      await repository.upsertDayRecord({
        habit,
        versions: state.habitVersions,
        pauseIntervals: state.pauseIntervals,
        date: dayKey,
        status: nextStatus,
        count: nextCount,
        edited: dayKey < state.todayKey,
      });

      if (nextStatus === 'completed' && existing?.status !== 'completed') {
        triggerHaptic(state.settings.hapticsEnabled, 'tick');
      }

      await syncAfterWrite();
      return {
        completedNow:
          nextStatus === 'completed' && existing?.status !== 'completed',
      };
    },

    skipHabitForDay: async (habitId, dayKeyArg) => {
      const state = get();
      const dayKey = dayKeyArg ?? state.todayKey;
      const habit = state.habits.find((h) => h.id === habitId);
      if (!habit) return;

      const existing = state.dayRecords.find(
        (r) => r.habitId === habitId && r.date === dayKey
      );
      const prevStatus: DayRecordStatus = existing?.status ?? 'none';
      const prevCount = existing?.count ?? 0;

      const nextStatus: DayRecordStatus =
        prevStatus === 'skipped' ? 'none' : 'skipped';

      await repository.upsertDayRecord({
        habit,
        versions: state.habitVersions,
        pauseIntervals: state.pauseIntervals,
        date: dayKey,
        status: nextStatus,
        count: nextStatus === 'skipped' ? 0 : prevCount,
        edited: dayKey < state.todayKey,
      });

      await syncAfterWrite();

      setToastWithTimeout({
        id: String(Date.now()),
        message:
          nextStatus === 'skipped'
            ? `Skipped "${habit.name}" for today`
            : `Restored "${habit.name}" to active`,
        canUndo: true,
        undoAction: async () => {
          await repository.upsertDayRecord({
            habit,
            versions: get().habitVersions,
            pauseIntervals: get().pauseIntervals,
            date: dayKey,
            status: prevStatus,
            count: prevCount,
            edited: dayKey < get().todayKey,
          });
          await syncAfterWrite();
        },
      });
    },

    updateDayRecord: async (habitId, dayKey, status, count, note, edited) => {
      const state = get();
      const habit = state.habits.find((h) => h.id === habitId);
      if (!habit) return;
      await repository.upsertDayRecord({
        habit,
        versions: state.habitVersions,
        pauseIntervals: state.pauseIntervals,
        date: dayKey,
        status,
        count,
        note,
        edited,
      });
      await syncAfterWrite();
    },

    createCategory: async (name) => {
      const cat = await repository.createCategory(name);
      await syncAfterWrite();
      return cat;
    },

    renameCategory: async (categoryId, newName) => {
      await repository.renameCategory(categoryId, newName);
      await syncAfterWrite();
    },

    deleteCategory: async (categoryId, reassignToCategoryId) => {
      await repository.deleteCategoryAndReassign(
        categoryId,
        reassignToCategoryId
      );
      await syncAfterWrite();
    },

    saveInsightReport: async (report) => {
      await repository.saveInsightReport(report);
      await syncAfterWrite();
    },

    importBackup: async (payload, mode) => {
      await repository.importBackup(payload, mode, get().todayKey);
      await syncAfterWrite(true);
    },

    loadDemoData: async () => {
      const { settings } = get();
      await repository.loadDemoData(settings.timezone, settings.rolloverHour);
      await syncAfterWrite(true);
    },

    removeDemoData: async () => {
      await repository.removeDemoData();
      await syncAfterWrite();
    },

    clearAllData: async () => {
      await repository.clearAllData();
      await syncAfterWrite();
    },
  };
});
