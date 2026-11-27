import type {
  Achievement,
  AchievementKey,
  DayKey,
  DayRecord,
  Habit,
  HabitVersion,
  PauseInterval,
  Settings,
} from '../../types';
import { addDaysToKey, enumerateDayKeys } from '../dates';
import {
  buildRecordMap,
  computeDayScore,
  computeWindowScore,
  getEarliestActivityDate,
} from '../scoring';
import { computeDailyStreak } from '../streaks';

export interface AchievementDefinition {
  key: AchievementKey;
  title: string;
  description: string;
  major: boolean; // uses StarBorder when unlocked
  target: number;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    key: 'first_completion',
    title: 'First Step',
    description: 'Complete your first scheduled habit.',
    major: false,
    target: 1,
  },
  {
    key: 'streak_3',
    title: 'Three-Day Cadence',
    description: 'Reach a 3-day qualifying consistency streak.',
    major: false,
    target: 3,
  },
  {
    key: 'streak_7',
    title: 'One Steady Week',
    description: 'Maintain a 7-day qualifying streak.',
    major: false,
    target: 7,
  },
  {
    key: 'streak_14',
    title: 'Fortnight Focus',
    description: 'Maintain a 14-day qualifying streak.',
    major: false,
    target: 14,
  },
  {
    key: 'streak_30',
    title: 'Thirty Days Strong',
    description: 'Maintain a 30-day qualifying streak.',
    major: true,
    target: 30,
  },
  {
    key: 'streak_60',
    title: 'Sixty-Day Anchor',
    description: 'Maintain a 60-day qualifying streak.',
    major: true,
    target: 60,
  },
  {
    key: 'streak_100',
    title: 'Centurion',
    description: 'Maintain a 100-day qualifying streak.',
    major: true,
    target: 100,
  },
  {
    key: 'streak_365',
    title: 'Year of Becoming',
    description: 'Maintain a 365-day qualifying streak.',
    major: true,
    target: 365,
  },
  {
    key: 'perfect_week',
    title: 'Complete Week',
    description: 'Achieve 100% completion across 7 consecutive active days.',
    major: false,
    target: 7,
  },
  {
    key: 'perfect_month',
    title: 'Complete Month',
    description: 'Achieve 100% completion across 30 consecutive active days.',
    major: true,
    target: 30,
  },
  {
    key: 'full_week_3_habits',
    title: 'Three-Pillar Week',
    description: 'Complete a 100% week with 3 or more active habits.',
    major: false,
    target: 7,
  },
  {
    key: 'consistency_80_30d',
    title: 'Sustained 80%',
    description: 'Hold an 80%+ consistency score over 30 days (min 14 active days).',
    major: true,
    target: 80,
  },
  {
    key: 'comeback',
    title: 'Quiet Return',
    description: 'Return and complete a full day after a missed day.',
    major: false,
    target: 1,
  },
  {
    key: 'completions_100',
    title: 'One Hundred Marks',
    description: 'Log 100 habit completions.',
    major: false,
    target: 100,
  },
  {
    key: 'completions_500',
    title: 'Five Hundred Marks',
    description: 'Log 500 habit completions.',
    major: true,
    target: 500,
  },
  {
    key: 'completions_1000',
    title: 'One Thousand Marks',
    description: 'Log 1,000 habit completions.',
    major: true,
    target: 1000,
  },
];

export interface AchievementProgress {
  def: AchievementDefinition;
  unlocked: Achievement | null;
  progressValue: number;
  progressPercent: number;
}

export function evaluateAchievements(
  todayKey: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[],
  existing: Achievement[],
  settings: Pick<Settings, 'weekStart' | 'streakThreshold'>
): {
  progressList: AchievementProgress[];
  newlyUnlocked: Achievement[];
} {
  const existingMap = new Map<AchievementKey, Achievement>(
    existing.map((a) => [a.key, a])
  );
  const completedRecords = records.filter((r) => r.status === 'completed');
  const totalCompletions = completedRecords.length;

  const streak = computeDailyStreak(
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings.streakThreshold,
    settings.weekStart
  );
  const bestStreak = Math.max(streak.current, streak.longest);

  const window30 = computeWindowScore(
    30,
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings
  );

  // Compute consecutive 100% days & comeback
  const earliest = getEarliestActivityDate(habits, records, todayKey);
  const allDays = enumerateDayKeys(earliest, todayKey);
  const recordMap = buildRecordMap(records);

  let maxPerfectRun = 0;
  let maxPerfect3HabitsRun = 0;
  let currentPerfect = 0;
  let currentPerfect3 = 0;
  let sawMiss = false;
  let comebackAchieved = false;

  for (const d of allDays) {
    const s = computeDayScore(
      d,
      habits,
      versions,
      pauseIntervals,
      recordMap,
      settings.weekStart
    );
    if (s.eligible === 0) continue;
    if (s.rate === 100) {
      currentPerfect += 1;
      maxPerfectRun = Math.max(maxPerfectRun, currentPerfect);
      if (s.eligible >= 3) {
        currentPerfect3 += 1;
        maxPerfect3HabitsRun = Math.max(maxPerfect3HabitsRun, currentPerfect3);
      } else {
        currentPerfect3 = 0;
      }
      if (sawMiss) {
        comebackAchieved = true;
      }
    } else {
      currentPerfect = 0;
      currentPerfect3 = 0;
      if (d < todayKey && s.completed < s.eligible) {
        sawMiss = true;
      }
    }
  }

  const now = new Date().toISOString();
  const newlyUnlocked: Achievement[] = [];

  const checkMet = (key: AchievementKey): { met: boolean; val: number } => {
    switch (key) {
      case 'first_completion':
        return { met: totalCompletions >= 1, val: Math.min(1, totalCompletions) };
      case 'streak_3':
        return { met: bestStreak >= 3, val: Math.min(3, bestStreak) };
      case 'streak_7':
        return { met: bestStreak >= 7, val: Math.min(7, bestStreak) };
      case 'streak_14':
        return { met: bestStreak >= 14, val: Math.min(14, bestStreak) };
      case 'streak_30':
        return { met: bestStreak >= 30, val: Math.min(30, bestStreak) };
      case 'streak_60':
        return { met: bestStreak >= 60, val: Math.min(60, bestStreak) };
      case 'streak_100':
        return { met: bestStreak >= 100, val: Math.min(100, bestStreak) };
      case 'streak_365':
        return { met: bestStreak >= 365, val: Math.min(365, bestStreak) };
      case 'perfect_week':
        return { met: maxPerfectRun >= 7, val: Math.min(7, maxPerfectRun) };
      case 'perfect_month':
        return { met: maxPerfectRun >= 30, val: Math.min(30, maxPerfectRun) };
      case 'full_week_3_habits':
        return {
          met: maxPerfect3HabitsRun >= 7,
          val: Math.min(7, maxPerfect3HabitsRun),
        };
      case 'consistency_80_30d': {
        const s = window30.score ?? 0;
        const met = window30.activeDaysCount >= 14 && s >= 80;
        return { met, val: window30.activeDaysCount >= 14 ? Math.min(80, s) : 0 };
      }
      case 'comeback':
        return { met: comebackAchieved, val: comebackAchieved ? 1 : 0 };
      case 'completions_100':
        return { met: totalCompletions >= 100, val: Math.min(100, totalCompletions) };
      case 'completions_500':
        return { met: totalCompletions >= 500, val: Math.min(500, totalCompletions) };
      case 'completions_1000':
        return {
          met: totalCompletions >= 1000,
          val: Math.min(1000, totalCompletions),
        };
    }
  };

  const progressList: AchievementProgress[] = ACHIEVEMENT_DEFINITIONS.map((def) => {
    let unlocked = existingMap.get(def.key) ?? null;
    const { met, val } = checkMet(def.key);

    if (!unlocked && met) {
      unlocked = {
        id: `ach_${def.key}`,
        key: def.key,
        unlockedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      newlyUnlocked.push(unlocked);
    }

    const progressValue = unlocked ? def.target : val;
    const progressPercent = unlocked
      ? 100
      : Math.min(99, Math.round((val / def.target) * 100));

    return {
      def,
      unlocked,
      progressValue,
      progressPercent,
    };
  });

  // Also check historical 30-day window from earliest if user imported older history
  if (addDaysToKey(todayKey, -30) > earliest) {
    // Already covered by window30 for current 30d; keep honest
  }

  return { progressList, newlyUnlocked };
}
