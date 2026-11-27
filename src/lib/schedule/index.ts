import type {
  DayKey,
  Habit,
  HabitSchedule,
  HabitVersion,
  PauseInterval,
} from '../../types';
import {
  diffDaysKeys,
  getDayOfMonth,
  getWeekdayOfKey,
  getWeekdayShortLabel,
} from '../dates';

export interface EffectiveHabitState {
  name: string;
  categoryName: string;
  schedule: HabitSchedule;
  targetPerDay: number;
  startDate: DayKey;
}

export function resolveHabitVersionForDate(
  habit: Habit,
  versions: HabitVersion[],
  dayKey: DayKey
): EffectiveHabitState {
  const habitVersions = versions
    .filter((v) => v.habitId === habit.id)
    .sort((a, b) => {
      if (a.validFrom !== b.validFrom) return a.validFrom.localeCompare(b.validFrom);
      return a.createdAt.localeCompare(b.createdAt);
    });

  if (habitVersions.length === 0) {
    return {
      name: habit.name,
      categoryName: habit.categoryName,
      schedule: habit.schedule,
      targetPerDay: habit.targetPerDay,
      startDate: habit.startDate,
    };
  }

  let matched: HabitVersion | null = null;
  for (const v of habitVersions) {
    if (v.validFrom <= dayKey) {
      matched = v;
    } else {
      break;
    }
  }

  const chosen = matched ?? habitVersions[0];
  return {
    name: chosen.name,
    categoryName: chosen.categoryName,
    schedule: chosen.schedule,
    targetPerDay: chosen.targetPerDay,
    startDate: chosen.startDate,
  };
}

export function isPausedOnDate(
  habitId: string,
  pauseIntervals: PauseInterval[],
  dayKey: DayKey
): boolean {
  return pauseIntervals.some(
    (p) =>
      p.habitId === habitId &&
      p.from <= dayKey &&
      (p.to === null || dayKey <= p.to)
  );
}

export function isHabitActiveOnDate(
  habit: Habit,
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  dayKey: DayKey
): boolean {
  if (habit.endDate !== null && dayKey > habit.endDate) {
    return false;
  }
  if (habit.status === 'deleted' && habit.endDate === null) {
    return false;
  }
  const effective = resolveHabitVersionForDate(habit, versions, dayKey);
  if (dayKey < effective.startDate) {
    return false;
  }
  if (isPausedOnDate(habit.id, pauseIntervals, dayKey)) {
    return false;
  }
  return true;
}

export function isScheduled(
  habit: Habit,
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  dayKey: DayKey
): boolean {
  if (!isHabitActiveOnDate(habit, versions, pauseIntervals, dayKey)) {
    return false;
  }

  const effective = resolveHabitVersionForDate(habit, versions, dayKey);
  const schedule = effective.schedule;

  switch (schedule.type) {
    case 'daily':
      return true;
    case 'weekdays': {
      const dow = getWeekdayOfKey(dayKey);
      return schedule.weekdays.includes(dow);
    }
    case 'times_per_week':
      return true;
    case 'every_n_days': {
      const interval = Math.max(1, schedule.intervalDays);
      const diff = diffDaysKeys(dayKey, effective.startDate);
      return diff >= 0 && diff % interval === 0;
    }
    case 'monthly_dates': {
      const dom = getDayOfMonth(dayKey);
      return schedule.monthDays.includes(dom);
    }
    default:
      return false;
  }
}

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function formatScheduleSummary(
  schedule: HabitSchedule,
  weekStart: 0 | 1 = 1
): string {
  switch (schedule.type) {
    case 'daily':
      return 'Every day';
    case 'weekdays': {
      if (schedule.weekdays.length === 0) return 'No days selected';
      if (schedule.weekdays.length === 7) return 'Every day';
      const sorted = [...new Set(schedule.weekdays)].sort((a, b) => {
        const oa = (a - weekStart + 7) % 7;
        const ob = (b - weekStart + 7) % 7;
        return oa - ob;
      });
      if (
        sorted.length === 5 &&
        [1, 2, 3, 4, 5].every((d) => sorted.includes(d))
      ) {
        return 'Weekdays (Mon–Fri)';
      }
      if (sorted.length === 2 && sorted.includes(0) && sorted.includes(6)) {
        return 'Weekends';
      }
      return `Every ${sorted.map(getWeekdayShortLabel).join(', ')}`;
    }
    case 'times_per_week':
      return `${schedule.timesPerWeek} ${
        schedule.timesPerWeek === 1 ? 'time' : 'times'
      } per week`;
    case 'every_n_days':
      return schedule.intervalDays === 1
        ? 'Every day'
        : `Every ${schedule.intervalDays} days`;
    case 'monthly_dates': {
      if (schedule.monthDays.length === 0) return 'No dates selected';
      const sorted = [...new Set(schedule.monthDays)].sort((a, b) => a - b);
      return `Monthly on ${sorted.map(ordinal).join(', ')}`;
    }
    default:
      return 'Custom schedule';
  }
}
