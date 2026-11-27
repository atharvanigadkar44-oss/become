import type {
  DayKey,
  DayRecord,
  Habit,
  HabitVersion,
  PauseInterval,
} from '../../types';
import { addDaysToKey, enumerateDayKeys } from '../dates';
import { isScheduled, resolveHabitVersionForDate } from '../schedule';
import {
  buildRecordMap,
  computeDayScore,
  getEarliestActivityDate,
} from '../scoring';

export interface StreakResult {
  current: number;
  longest: number;
  longestRange: { from: DayKey; to: DayKey } | null;
}

export function computeDailyStreak(
  todayKey: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[],
  streakThreshold: 100 | 80,
  weekStart: 0 | 1
): StreakResult {
  const earliest = getEarliestActivityDate(habits, records, todayKey);
  const days = enumerateDayKeys(earliest, todayKey);
  const recordMap = buildRecordMap(records);

  let longest = 0;
  let longestRange: { from: DayKey; to: DayKey } | null = null;
  let run = 0;
  let runStart: DayKey | null = null;
  let lastQualifiedDay: DayKey | null = null;

  // Walk chronologically to compute longest and streak ending before/at today
  let runBeforeToday = 0;
  let todayQualified = false;
  let todayEligible = 0;

  for (const d of days) {
    const summary = computeDayScore(
      d,
      habits,
      versions,
      pauseIntervals,
      recordMap,
      weekStart
    );

    if (d === todayKey) {
      todayEligible = summary.eligible;
      runBeforeToday = run;
    }

    if (summary.eligible === 0) {
      // Zero-eligible day neither extends nor breaks streak
      continue;
    }

    const qualified =
      summary.rate !== null && summary.rate >= streakThreshold;

    if (qualified) {
      if (run === 0) runStart = d;
      run += 1;
      lastQualifiedDay = d;
      if (d === todayKey) todayQualified = true;
      if (run > longest) {
        longest = run;
        longestRange = runStart ? { from: runStart, to: lastQualifiedDay } : null;
      }
    } else {
      if (d !== todayKey) {
        run = 0;
        runStart = null;
      }
    }
  }

  let current = 0;
  if (todayEligible === 0) {
    current = runBeforeToday;
  } else if (todayQualified) {
    current = run;
  } else {
    // Today isn't finished yet; yesterday's active streak remains alive until day ends
    current = runBeforeToday;
  }

  return {
    current,
    longest,
    longestRange,
  };
}

export function computeHabitStreak(
  habit: Habit,
  todayKey: DayKey,
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[]
): StreakResult {
  const start = habit.startDate <= todayKey ? habit.startDate : todayKey;
  const end =
    habit.endDate && habit.endDate < todayKey ? habit.endDate : todayKey;
  const days = enumerateDayKeys(start, end);
  const recordMap = buildRecordMap(records);

  let longest = 0;
  let longestRange: { from: DayKey; to: DayKey } | null = null;
  let run = 0;
  let runStart: DayKey | null = null;
  let lastDoneDay: DayKey | null = null;

  let runBeforeToday = 0;
  let todayDone = false;
  let todayScheduled = false;

  for (const d of days) {
    const rec = recordMap.get(`${habit.id}::${d}`);
    const eff = resolveHabitVersionForDate(habit, versions, d);
    const scheduled = isScheduled(habit, versions, pauseIntervals, d);

    if (d === todayKey) {
      runBeforeToday = run;
      todayScheduled = scheduled && rec?.status !== 'skipped';
    }

    if (!scheduled || rec?.status === 'skipped') {
      // Unscheduled, paused, or skipped days bridge without breaking
      continue;
    }

    // For flexible weekly habits, any completed day adds to streak; non-completed days don't break unless the entire week failed (handled naturally via scheduled check or completed count)
    if (eff.schedule.type === 'times_per_week') {
      if (rec?.status === 'completed') {
        if (run === 0) runStart = d;
        run += 1;
        lastDoneDay = d;
        if (d === todayKey) todayDone = true;
        if (run > longest) {
          longest = run;
          longestRange = runStart ? { from: runStart, to: lastDoneDay } : null;
        }
      }
      continue;
    }

    if (rec?.status === 'completed') {
      if (run === 0) runStart = d;
      run += 1;
      lastDoneDay = d;
      if (d === todayKey) todayDone = true;
      if (run > longest) {
        longest = run;
        longestRange = runStart ? { from: runStart, to: lastDoneDay } : null;
      }
    } else if (d !== todayKey) {
      run = 0;
      runStart = null;
    }
  }

  let current = 0;
  if (habit.status === 'deleted' || habit.status === 'archived') {
    current = 0;
  } else if (!todayScheduled) {
    current = runBeforeToday;
  } else if (todayDone) {
    current = run;
  } else {
    current = runBeforeToday;
  }

  // Also check if habit had a streak right up to yesterday when today isn't done
  if (current === 0 && todayKey > start && !todayDone && todayScheduled) {
    const yesterday = addDaysToKey(todayKey, -1);
    if (yesterday >= start) {
      current = runBeforeToday;
    }
  }

  return {
    current,
    longest,
    longestRange,
  };
}
