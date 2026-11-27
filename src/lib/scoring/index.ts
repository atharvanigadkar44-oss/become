import type {
  DayKey,
  DayRecord,
  Habit,
  HabitVersion,
  PauseInterval,
  ScoreWindow,
  Settings,
} from '../../types';
import {
  addDaysToKey,
  diffDaysKeys,
  enumerateDayKeys,
  formatTimeHourFromIso,
  getWeekdayOfKey,
  getWeekdayShortLabel,
  getWeekStartKey,
} from '../dates';
import {
  isHabitActiveOnDate,
  isScheduled,
  resolveHabitVersionForDate,
} from '../schedule';

export interface RatingTier {
  label: 'Starting' | 'Building' | 'Steady' | 'Strong' | 'Exceptional';
  min: number;
  max: number;
}

export const RATING_TIERS: RatingTier[] = [
  { label: 'Starting', min: 0, max: 39 },
  { label: 'Building', min: 40, max: 59 },
  { label: 'Steady', min: 60, max: 74 },
  { label: 'Strong', min: 75, max: 89 },
  { label: 'Exceptional', min: 90, max: 100 },
];

export function getRatingLabel(score: number | null): RatingTier['label'] | null {
  if (score === null) return null;
  for (const tier of RATING_TIERS) {
    if (score >= tier.min && score <= tier.max) return tier.label;
  }
  return 'Exceptional';
}

export interface DayScoreSummary {
  date: DayKey;
  eligible: number;
  completed: number;
  skipped: number;
  rate: number | null; // 0..100 integer or null if 0 eligible
}

export function buildRecordMap(records: DayRecord[]): Map<string, DayRecord> {
  const map = new Map<string, DayRecord>();
  for (const r of records) {
    map.set(`${r.habitId}::${r.date}`, r);
  }
  return map;
}

export function getEarliestActivityDate(
  habits: Habit[],
  records: DayRecord[],
  fallbackDay: DayKey
): DayKey {
  let minDay = fallbackDay;
  for (const h of habits) {
    if (h.startDate && h.startDate < minDay) minDay = h.startDate;
  }
  for (const r of records) {
    if (r.date && r.date < minDay) minDay = r.date;
  }
  return minDay;
}

export function getWeeklyCompletionsCount(
  habitId: string,
  dayKey: DayKey,
  weekStart: 0 | 1,
  recordMap: Map<string, DayRecord>
): number {
  const start = getWeekStartKey(dayKey, weekStart);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDaysToKey(start, i);
    const rec = recordMap.get(`${habitId}::${d}`);
    if (rec?.status === 'completed') count += 1;
  }
  return count;
}

export function computeDayScore(
  dayKey: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  recordMap: Map<string, DayRecord>,
  weekStart: 0 | 1
): DayScoreSummary {
  let eligible = 0;
  let completed = 0;
  let skipped = 0;

  for (const habit of habits) {
    const rec = recordMap.get(`${habit.id}::${dayKey}`);
    const eff = resolveHabitVersionForDate(habit, versions, dayKey);
    const scheduled = isScheduled(habit, versions, pauseIntervals, dayKey);

    if (!scheduled) {
      // Historical snapshot preservation: if a completed record exists from that day when it was scheduled
      if (rec?.snapshot?.scheduled) {
        if (rec.status === 'skipped') {
          skipped += 1;
        } else {
          eligible += 1;
          if (rec.status === 'completed') completed += 1;
        }
      }
      continue;
    }

    if (rec?.status === 'skipped') {
      skipped += 1;
      continue;
    }

    if (eff.schedule.type === 'times_per_week') {
      const weekCount = getWeeklyCompletionsCount(
        habit.id,
        dayKey,
        weekStart,
        recordMap
      );
      if (rec?.status === 'completed') {
        eligible += 1;
        completed += 1;
      } else if (weekCount < eff.schedule.timesPerWeek) {
        eligible += 1;
      }
      continue;
    }

    eligible += 1;
    if (rec?.status === 'completed') {
      completed += 1;
    }
  }

  return {
    date: dayKey,
    eligible,
    completed,
    skipped,
    rate: eligible > 0 ? Math.round((completed / eligible) * 100) : null,
  };
}

export interface WindowScoreResult {
  window: ScoreWindow;
  fromDate: DayKey;
  toDate: DayKey;
  eligibleSlots: number;
  completedSlots: number;
  score: number | null;
  recencyWeightedScore: number | null;
  deltaVsPrevious: number | null;
  rating: RatingTier['label'] | null;
  formulaText: string;
  activeDaysCount: number;
  dailySeries: DayScoreSummary[];
}

export function computeRangeScore(
  fromDate: DayKey,
  toDate: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[],
  weekStart: 0 | 1
): {
  eligibleSlots: number;
  completedSlots: number;
  score: number | null;
  recencyWeightedScore: number | null;
  dailySeries: DayScoreSummary[];
  activeDaysCount: number;
} {
  const days = enumerateDayKeys(fromDate, toDate);
  const recordMap = buildRecordMap(records);

  // Per-day base series (for daily trend chart & recency weight)
  const dailySeries = days.map((d) =>
    computeDayScore(d, habits, versions, pauseIntervals, recordMap, weekStart)
  );

  // Exact window totals respecting flexible weekly caps
  let eligibleSlots = 0;
  let completedSlots = 0;

  // Group flexible weekly habits by habitId + weekStartKey
  const flexBuckets = new Map<
    string,
    { target: number; activeDays: number; completions: number }
  >();

  for (const d of days) {
    const weekKey = getWeekStartKey(d, weekStart);
    for (const habit of habits) {
      const rec = recordMap.get(`${habit.id}::${d}`);
      const eff = resolveHabitVersionForDate(habit, versions, d);
      const active = isHabitActiveOnDate(habit, versions, pauseIntervals, d);

      if (eff.schedule.type === 'times_per_week' && active) {
        if (rec?.status === 'skipped') continue;
        const bKey = `${habit.id}::${weekKey}`;
        const bucket = flexBuckets.get(bKey) ?? {
          target: eff.schedule.timesPerWeek,
          activeDays: 0,
          completions: 0,
        };
        bucket.activeDays += 1;
        if (rec?.status === 'completed') bucket.completions += 1;
        flexBuckets.set(bKey, bucket);
        continue;
      }

      const scheduled = isScheduled(habit, versions, pauseIntervals, d);
      if (scheduled) {
        if (rec?.status === 'skipped') continue;
        eligibleSlots += 1;
        if (rec?.status === 'completed') completedSlots += 1;
      } else if (rec?.snapshot?.scheduled) {
        if (rec.status === 'skipped') continue;
        eligibleSlots += 1;
        if (rec.status === 'completed') completedSlots += 1;
      }
    }
  }

  for (const bucket of flexBuckets.values()) {
    const cap = Math.min(bucket.target, bucket.activeDays);
    eligibleSlots += cap;
    completedSlots += Math.min(cap, bucket.completions);
  }

  const score =
    eligibleSlots > 0 ? Math.round((completedSlots / eligibleSlots) * 100) : null;

  // Recency-weighted secondary figure over daily rates (excludes 0-eligible days)
  const windowLength = Math.max(1, days.length);
  const halfLife = Math.max(3, windowLength / 3);
  let weightedSum = 0;
  let weightTotal = 0;
  let activeDaysCount = 0;

  for (const item of dailySeries) {
    if (item.eligible === 0 || item.rate === null) continue;
    activeDaysCount += 1;
    const daysAgo = Math.max(0, diffDaysKeys(toDate, item.date));
    const weight = Math.pow(0.5, daysAgo / halfLife) * item.eligible;
    weightedSum += (item.completed / item.eligible) * 100 * weight;
    weightTotal += weight;
  }

  const recencyWeightedScore =
    weightTotal > 0 ? Math.round(weightedSum / weightTotal) : null;

  return {
    eligibleSlots,
    completedSlots,
    score,
    recencyWeightedScore,
    dailySeries,
    activeDaysCount,
  };
}

export function computeWindowScore(
  window: ScoreWindow,
  todayKey: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[],
  settings: Pick<Settings, 'weekStart'>
): WindowScoreResult {
  const earliest = getEarliestActivityDate(habits, records, todayKey);
  const fromDate =
    window === 'all'
      ? earliest
      : addDaysToKey(todayKey, -(window - 1));

  const current = computeRangeScore(
    fromDate,
    todayKey,
    habits,
    versions,
    pauseIntervals,
    records,
    settings.weekStart
  );

  let deltaVsPrevious: number | null = null;
  if (window !== 'all' && current.score !== null) {
    const prevTo = addDaysToKey(fromDate, -1);
    const prevFrom = addDaysToKey(prevTo, -(window - 1));
    const prev = computeRangeScore(
      prevFrom,
      prevTo,
      habits,
      versions,
      pauseIntervals,
      records,
      settings.weekStart
    );
    if (prev.eligibleSlots > 0 && prev.score !== null) {
      deltaVsPrevious = current.score - prev.score;
    }
  }

  const windowLabel = window === 'all' ? 'all time' : `${window} days`;
  const formulaText =
    current.eligibleSlots > 0 && current.score !== null
      ? `${current.completedSlots} of ${current.eligibleSlots} scheduled habits completed over ${windowLabel} = ${current.score}%`
      : `No scheduled habits recorded over ${windowLabel} yet.`;

  return {
    window,
    fromDate,
    toDate: todayKey,
    eligibleSlots: current.eligibleSlots,
    completedSlots: current.completedSlots,
    score: current.score,
    recencyWeightedScore: current.recencyWeightedScore,
    deltaVsPrevious,
    rating: getRatingLabel(current.score),
    formulaText,
    activeDaysCount: current.activeDaysCount,
    dailySeries: current.dailySeries,
  };
}

export interface WeekdayPerformance {
  weekday: number; // 0..6
  label: string;
  eligible: number;
  completed: number;
  rate: number | null;
}

export function computeWeekdayPerformance(
  dailySeries: DayScoreSummary[],
  weekStart: 0 | 1
): WeekdayPerformance[] {
  const buckets = Array.from({ length: 7 }, (_, i) => ({
    weekday: i,
    label: getWeekdayShortLabel(i),
    eligible: 0,
    completed: 0,
  }));

  for (const day of dailySeries) {
    if (day.eligible === 0) continue;
    const dow = getWeekdayOfKey(day.date);
    buckets[dow].eligible += day.eligible;
    buckets[dow].completed += day.completed;
  }

  const ordered: WeekdayPerformance[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const dow = (weekStart + offset) % 7;
    const b = buckets[dow];
    ordered.push({
      ...b,
      rate: b.eligible > 0 ? Math.round((b.completed / b.eligible) * 100) : null,
    });
  }
  return ordered;
}

export interface HabitConsistencyMetric {
  habitId: string;
  name: string;
  categoryName: string;
  status: Habit['status'];
  eligibleDays: number;
  completedDays: number;
  rate: number | null;
  hasEnoughData: boolean; // >= 7 eligible days
}

export function computeHabitConsistencyRankings(
  fromDate: DayKey,
  toDate: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[],
  weekStart: 0 | 1
): HabitConsistencyMetric[] {
  const days = enumerateDayKeys(fromDate, toDate);
  const recordMap = buildRecordMap(records);

  return habits
    .filter((h) => h.status !== 'deleted')
    .map((habit) => {
      let eligible = 0;
      let completed = 0;
      const flexWeeks = new Map<string, { target: number; active: number; done: number }>();

      for (const d of days) {
        const rec = recordMap.get(`${habit.id}::${d}`);
        const eff = resolveHabitVersionForDate(habit, versions, d);
        const active = isHabitActiveOnDate(habit, versions, pauseIntervals, d);

        if (eff.schedule.type === 'times_per_week' && active) {
          if (rec?.status === 'skipped') continue;
          const wk = getWeekStartKey(d, weekStart);
          const b = flexWeeks.get(wk) ?? {
            target: eff.schedule.timesPerWeek,
            active: 0,
            done: 0,
          };
          b.active += 1;
          if (rec?.status === 'completed') b.done += 1;
          flexWeeks.set(wk, b);
          continue;
        }

        if (isScheduled(habit, versions, pauseIntervals, d)) {
          if (rec?.status === 'skipped') continue;
          eligible += 1;
          if (rec?.status === 'completed') completed += 1;
        }
      }

      for (const b of flexWeeks.values()) {
        const cap = Math.min(b.target, b.active);
        eligible += cap;
        completed += Math.min(cap, b.done);
      }

      return {
        habitId: habit.id,
        name: habit.name,
        categoryName: habit.categoryName,
        status: habit.status,
        eligibleDays: eligible,
        completedDays: completed,
        rate: eligible > 0 ? Math.round((completed / eligible) * 100) : null,
        hasEnoughData: eligible >= 7,
      };
    })
    .sort((a, b) => {
      if (a.rate === null && b.rate === null) return 0;
      if (a.rate === null) return 1;
      if (b.rate === null) return -1;
      return b.rate - a.rate;
    });
}

export interface CategoryBreakdownItem {
  categoryName: string;
  eligible: number;
  completed: number;
  rate: number | null;
}

export function computeCategoryBreakdown(
  fromDate: DayKey,
  toDate: DayKey,
  habits: Habit[],
  versions: HabitVersion[],
  pauseIntervals: PauseInterval[],
  records: DayRecord[]
): CategoryBreakdownItem[] {
  const days = enumerateDayKeys(fromDate, toDate);
  const recordMap = buildRecordMap(records);
  const map = new Map<string, { eligible: number; completed: number }>();

  for (const d of days) {
    for (const habit of habits) {
      const rec = recordMap.get(`${habit.id}::${d}`);
      const scheduled = isScheduled(habit, versions, pauseIntervals, d);
      if (!scheduled && !rec?.snapshot?.scheduled) continue;
      if (rec?.status === 'skipped') continue;

      const catName =
        rec?.snapshot?.categoryName ??
        resolveHabitVersionForDate(habit, versions, d).categoryName;
      const entry = map.get(catName) ?? { eligible: 0, completed: 0 };
      entry.eligible += 1;
      if (rec?.status === 'completed') entry.completed += 1;
      map.set(catName, entry);
    }
  }

  return Array.from(map.entries())
    .map(([categoryName, v]) => ({
      categoryName,
      eligible: v.eligible,
      completed: v.completed,
      rate: v.eligible > 0 ? Math.round((v.completed / v.eligible) * 100) : null,
    }))
    .sort((a, b) => b.eligible - a.eligible);
}

export interface TimeOfDayBucket {
  key: 'morning' | 'afternoon' | 'evening' | 'night';
  label: string;
  rangeLabel: string;
  count: number;
  percentage: number;
}

export function computeTimeOfDayPattern(
  records: DayRecord[],
  timezone: string,
  fromDate?: DayKey,
  toDate?: DayKey
): TimeOfDayBucket[] {
  const counts = {
    morning: 0, // 05-11
    afternoon: 0, // 12-16
    evening: 0, // 17-21
    night: 0, // 22-04
  };

  for (const r of records) {
    if (r.status !== 'completed' || !r.completedAt) continue;
    if (fromDate && r.date < fromDate) continue;
    if (toDate && r.date > toDate) continue;
    const h = formatTimeHourFromIso(r.completedAt, timezone);
    if (h >= 5 && h < 12) counts.morning += 1;
    else if (h >= 12 && h < 17) counts.afternoon += 1;
    else if (h >= 17 && h < 22) counts.evening += 1;
    else counts.night += 1;
  }

  const total =
    counts.morning + counts.afternoon + counts.evening + counts.night;

  return [
    {
      key: 'morning',
      label: 'Morning',
      rangeLabel: '5am – 12pm',
      count: counts.morning,
      percentage: total > 0 ? Math.round((counts.morning / total) * 100) : 0,
    },
    {
      key: 'afternoon',
      label: 'Afternoon',
      rangeLabel: '12pm – 5pm',
      count: counts.afternoon,
      percentage: total > 0 ? Math.round((counts.afternoon / total) * 100) : 0,
    },
    {
      key: 'evening',
      label: 'Evening',
      rangeLabel: '5pm – 10pm',
      count: counts.evening,
      percentage: total > 0 ? Math.round((counts.evening / total) * 100) : 0,
    },
    {
      key: 'night',
      label: 'Late night',
      rangeLabel: '10pm – 5am',
      count: counts.night,
      percentage: total > 0 ? Math.round((counts.night / total) * 100) : 0,
    },
  ];
}
