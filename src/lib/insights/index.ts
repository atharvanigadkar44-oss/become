import type {
  DayKey,
  DayRecord,
  Habit,
  HabitVersion,
  InsightReport,
  PauseInterval,
  Settings,
} from '../../types';
import {
  addDaysToKey,
  formatShortDate,
  getWeekdayFullLabel,
  getWeekdayOfKey,
} from '../dates';
import {
  computeHabitConsistencyRankings,
  computeTimeOfDayPattern,
  computeWeekdayPerformance,
  computeWindowScore,
} from '../scoring';
import { computeDailyStreak } from '../streaks';

export interface StatisticalInsight {
  id: string;
  title: string;
  summary: string;
  evidence: string;
  tone: 'positive' | 'neutral' | 'attention';
}

export interface CoachAggregatedSummary {
  periodLabel: string;
  score: number | null;
  totalCompleted: number;
  totalScheduled: number;
  currentStreak: number;
  longestStreak: number;
  bestHabit: { name: string; rate: number } | null;
  weakestHabit: { name: string; rate: number } | null;
  bestWeekday: { label: string; rate: number } | null;
  weekdayRate: number | null;
  weekendRate: number | null;
  deltaVsPrevious: number | null;
}

export function computeStatisticalInsights(
  todayKey: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[],
  settings: Pick<Settings, 'weekStart' | 'streakThreshold' | 'timezone'>
): {
  insights: StatisticalInsight[];
  aggregated: CoachAggregatedSummary;
} {
  const window30 = computeWindowScore(
    30,
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings
  );
  const window7 = computeWindowScore(
    7,
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings
  );
  const streak = computeDailyStreak(
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings.streakThreshold,
    settings.weekStart
  );
  const rankings = computeHabitConsistencyRankings(
    window30.fromDate,
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings.weekStart
  );
  const qualifiedHabits = rankings.filter((h) => h.hasEnoughData && h.rate !== null);
  const weekdayPerf = computeWeekdayPerformance(
    window30.dailySeries,
    settings.weekStart
  ).filter((w) => w.eligible >= 2 && w.rate !== null);

  const insights: StatisticalInsight[] = [];

  const bestHabit = qualifiedHabits.length > 0 ? qualifiedHabits[0] : null;
  const weakestHabit =
    qualifiedHabits.length > 1
      ? qualifiedHabits[qualifiedHabits.length - 1]
      : null;

  if (bestHabit && bestHabit.rate !== null) {
    insights.push({
      id: 'best-habit',
      title: 'Anchor habit',
      summary: `${bestHabit.name} is your steadiest rhythm over the last 30 days.`,
      evidence: `${bestHabit.completedDays} of ${bestHabit.eligibleDays} scheduled days (${bestHabit.rate}%)`,
      tone: 'positive',
    });
  }

  if (
    weakestHabit &&
    weakestHabit.rate !== null &&
    bestHabit &&
    weakestHabit.habitId !== bestHabit.habitId &&
    weakestHabit.rate < 75
  ) {
    insights.push({
      id: 'weakest-habit',
      title: 'Needs gentler friction',
      summary: `${weakestHabit.name} has the lowest completion rate among established habits.`,
      evidence: `${weakestHabit.completedDays} of ${weakestHabit.eligibleDays} scheduled days (${weakestHabit.rate}%)`,
      tone: 'attention',
    });
  }

  // Weekday vs weekend comparison
  let wdEligible = 0;
  let wdCompleted = 0;
  let weEligible = 0;
  let weCompleted = 0;
  for (const day of window30.dailySeries) {
    if (day.eligible === 0) continue;
    const dow = getWeekdayOfKey(day.date);
    if (dow === 0 || dow === 6) {
      weEligible += day.eligible;
      weCompleted += day.completed;
    } else {
      wdEligible += day.eligible;
      wdCompleted += day.completed;
    }
  }
  const weekdayRate =
    wdEligible >= 5 ? Math.round((wdCompleted / wdEligible) * 100) : null;
  const weekendRate =
    weEligible >= 3 ? Math.round((weCompleted / weEligible) * 100) : null;

  if (weekdayRate !== null && weekendRate !== null) {
    const gap = weekdayRate - weekendRate;
    if (Math.abs(gap) >= 10) {
      insights.push({
        id: 'weekday-vs-weekend',
        title: gap > 0 ? 'Weekdays lead weekends' : 'Weekends lead weekdays',
        summary:
          gap > 0
            ? `Your routine holds firmer Monday through Friday (${weekdayRate}%) than on weekends (${weekendRate}%).`
            : `You follow through more consistently on weekends (${weekendRate}%) than weekdays (${weekdayRate}%).`,
        evidence: `${wdCompleted}/${wdEligible} weekday slots · ${weCompleted}/${weEligible} weekend slots`,
        tone: 'neutral',
      });
    }
  }

  // Best weekday
  const sortedDays = [...weekdayPerf].sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
  const bestWeekday = sortedDays.length > 0 ? sortedDays[0] : null;
  if (bestWeekday && bestWeekday.rate !== null) {
    const fullName = getWeekdayFullLabel(bestWeekday.weekday);
    insights.push({
      id: 'best-weekday',
      title: 'Peak day of week',
      summary: `${fullName} is your most reliable day.`,
      evidence: `${bestWeekday.completed} of ${bestWeekday.eligible} completed (${bestWeekday.rate}%)`,
      tone: 'positive',
    });
  }

  // Improvement vs previous period
  if (window7.deltaVsPrevious !== null && Math.abs(window7.deltaVsPrevious) >= 3) {
    const up = window7.deltaVsPrevious > 0;
    insights.push({
      id: 'recent-delta',
      title: up ? 'Momentum rising' : 'Slight dip this week',
      summary: up
        ? `Your 7-day consistency rose by ${window7.deltaVsPrevious} percentage points compared to the prior week.`
        : `Your 7-day consistency is ${Math.abs(window7.deltaVsPrevious)} percentage points below the prior week.`,
      evidence: `7-day score: ${window7.score ?? 0}% (${window7.completedSlots}/${window7.eligibleSlots})`,
      tone: up ? 'positive' : 'attention',
    });
  }

  // Longest streak insight
  if (streak.longest >= 3 && streak.longestRange) {
    insights.push({
      id: 'longest-streak',
      title: 'Longest uninterrupted run',
      summary: `Your longest streak reached ${streak.longest} qualifying days.`,
      evidence: `${formatShortDate(streak.longestRange.from)} – ${formatShortDate(
        streak.longestRange.to
      )}`,
      tone: 'positive',
    });
  }

  // Time of day pattern
  const timeBuckets = computeTimeOfDayPattern(
    records,
    settings.timezone,
    window30.fromDate,
    todayKey
  );
  const totalTimed = timeBuckets.reduce((acc, b) => acc + b.count, 0);
  if (totalTimed >= 5) {
    const peakTime = [...timeBuckets].sort((a, b) => b.count - a.count)[0];
    insights.push({
      id: 'time-of-day',
      title: 'Natural rhythm window',
      summary: `Most completions happen in the ${peakTime.label.toLowerCase()} (${peakTime.rangeLabel}).`,
      evidence: `${peakTime.count} of ${totalTimed} logged completions (${peakTime.percentage}%)`,
      tone: 'neutral',
    });
  }

  return {
    insights,
    aggregated: {
      periodLabel: 'Last 30 days',
      score: window30.score,
      totalCompleted: window30.completedSlots,
      totalScheduled: window30.eligibleSlots,
      currentStreak: streak.current,
      longestStreak: streak.longest,
      bestHabit:
        bestHabit && bestHabit.rate !== null
          ? { name: bestHabit.name, rate: bestHabit.rate }
          : null,
      weakestHabit:
        weakestHabit && weakestHabit.rate !== null
          ? { name: weakestHabit.name, rate: weakestHabit.rate }
          : null,
      bestWeekday:
        bestWeekday && bestWeekday.rate !== null
          ? {
              label: getWeekdayFullLabel(bestWeekday.weekday),
              rate: bestWeekday.rate,
            }
          : null,
      weekdayRate,
      weekendRate,
      deltaVsPrevious: window7.deltaVsPrevious,
    },
  };
}

export function generatePeriodReport(
  periodType: 'weekly' | 'monthly',
  todayKey: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[],
  settings: Pick<Settings, 'weekStart' | 'streakThreshold' | 'timezone'>
): InsightReport {
  const daysBack = periodType === 'weekly' ? 6 : 29;
  const fromDate = addDaysToKey(todayKey, -daysBack);
  const windowNum = periodType === 'weekly' ? 7 : 30;
  const scoreRes = computeWindowScore(
    windowNum,
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings
  );
  const rankings = computeHabitConsistencyRankings(
    fromDate,
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings.weekStart
  );
  const weekdayPerf = computeWeekdayPerformance(
    scoreRes.dailySeries,
    settings.weekStart
  );
  const { aggregated } = computeStatisticalInsights(
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings
  );

  const periodKey = `${periodType}:${fromDate}:${todayKey}`;
  const periodLabel =
    periodType === 'weekly'
      ? `Weekly Review (${formatShortDate(fromDate)} – ${formatShortDate(todayKey)})`
      : `Monthly Review (${formatShortDate(fromDate)} – ${formatShortDate(todayKey)})`;

  const wins: string[] = [];
  const risks: string[] = [];
  const suggestions: string[] = [];

  if (scoreRes.score !== null) {
    wins.push(
      `Completed ${scoreRes.completedSlots} of ${scoreRes.eligibleSlots} scheduled habits (${scoreRes.score}%).`
    );
  }
  const strongHabits = rankings.filter((r) => (r.rate ?? 0) >= 80 && r.eligibleDays >= 3);
  if (strongHabits.length > 0) {
    wins.push(
      `${strongHabits[0].name} stayed steady at ${strongHabits[0].rate}% (${strongHabits[0].completedDays}/${strongHabits[0].eligibleDays}).`
    );
  }
  if (aggregated.currentStreak > 0) {
    wins.push(`Active daily streak stands at ${aggregated.currentStreak} days.`);
  }

  const struggling = rankings.filter(
    (r) => r.rate !== null && r.rate < 60 && r.eligibleDays >= 3
  );
  if (struggling.length > 0) {
    const lowest = struggling[struggling.length - 1];
    risks.push(
      `${lowest.name} slipped to ${lowest.rate}% (${lowest.completedDays}/${lowest.eligibleDays}).`
    );
  }
  const weakDay = weekdayPerf
    .filter((d) => d.eligible >= 1 && d.rate !== null)
    .sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0))[0];
  if (weakDay && weakDay.rate !== null && weakDay.rate < 70) {
    risks.push(
      `${getWeekdayFullLabel(weakDay.weekday)} had the lowest completion rate (${weakDay.rate}%).`
    );
  }

  if (struggling.length > 0) {
    suggestions.push(
      `Lower the daily friction on "${struggling[struggling.length - 1].name}" or pair it immediately after your strongest habit.`
    );
  }
  if (weakDay && weakDay.rate !== null && weakDay.rate < 70) {
    suggestions.push(
      `Protect your ${getWeekdayFullLabel(weakDay.weekday)} schedule—consider pausing or adjusting non-essential habits on that day.`
    );
  }
  if (
    aggregated.weekendRate !== null &&
    aggregated.weekdayRate !== null &&
    aggregated.weekdayRate - aggregated.weekendRate >= 15
  ) {
    suggestions.push(
      'Switch weekend-heavy habits to specific weekdays (Mon–Fri) if weekends have different rhythms.'
    );
  }
  while (suggestions.length < 3) {
    if (suggestions.length === 0) {
      suggestions.push('Keep your morning anchor habit small enough that you can finish it on busy days.');
    } else if (suggestions.length === 1) {
      suggestions.push('Review skipped or missed days in History to notice whether timing—not motivation—is the bottleneck.');
    } else {
      suggestions.push('Maintain one clear focus for the next 7 days rather than adding multiple new habits at once.');
    }
  }

  const focus =
    struggling.length > 0
      ? `Rebuilding cadence on "${struggling[struggling.length - 1].name}"`
      : strongHabits.length > 0
        ? `Protecting your ${strongHabits[0].name} anchor`
        : 'Establishing your first steady 7-day baseline';

  const summary =
    scoreRes.eligibleSlots > 0
      ? `Over this ${periodType === 'weekly' ? '7-day' : '30-day'} window, you completed ${scoreRes.completedSlots} of ${scoreRes.eligibleSlots} scheduled habits for a ${scoreRes.score}% consistency score.`
      : 'Not enough scheduled habit days in this period yet to build a full review.';

  return {
    id: periodKey,
    periodKey,
    periodType,
    periodLabel,
    fromDate,
    toDate: todayKey,
    generatedAt: new Date().toISOString(),
    summary,
    score: scoreRes.score,
    completedSlots: scoreRes.completedSlots,
    eligibleSlots: scoreRes.eligibleSlots,
    wins,
    risks,
    suggestions: suggestions.slice(0, 3),
    focus,
  };
}
