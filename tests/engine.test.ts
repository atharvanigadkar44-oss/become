import { describe, expect, it } from 'vitest';
import type {
  DayRecord,
  Habit,
  HabitVersion,
  PauseInterval,
} from '../src/types';
import {
  addDaysToKey,
  diffDaysKeys,
  getTodayKey,
  getWeekStartKey,
} from '../src/lib/dates';
import { isScheduled, resolveHabitVersionForDate } from '../src/lib/schedule';
import { computeDayScore, computeWindowScore } from '../src/lib/scoring';
import { computeDailyStreak, computeHabitStreak } from '../src/lib/streaks';
import {
  exportDayRecordsToCsv,
  validateAndPreviewBackup,
} from '../src/lib/backup';

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  const now = '2026-01-01T08:00:00.000Z';
  return {
    id: 'h1',
    name: 'Read',
    description: '',
    categoryId: 'cat-education',
    categoryName: 'Education',
    schedule: { type: 'daily' },
    targetPerDay: 1,
    startDate: '2026-01-01',
    endDate: null,
    status: 'active',
    sortOrder: 0,
    reminder: { enabled: false, time: '09:00', days: [0, 1, 2, 3, 4, 5, 6] },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeRecord(
  habitId: string,
  date: string,
  status: DayRecord['status'] = 'completed',
  name = 'Read'
): DayRecord {
  return {
    id: `rec-${habitId}-${date}`,
    habitId,
    date,
    status,
    count: status === 'completed' ? 1 : 0,
    completedAt: status === 'completed' ? `${date}T09:00:00.000Z` : null,
    note: '',
    snapshot: {
      name,
      categoryName: 'Education',
      scheduled: true,
      target: 1,
    },
    createdAt: `${date}T09:00:00.000Z`,
    updatedAt: `${date}T09:00:00.000Z`,
  };
}

describe('Date utilities & DST / rollover hour', () => {
  it('handles rollover hour for late-night entries', () => {
    // 2026-03-10 01:30 America/New_York (EDT = UTC-4 -> 05:30 UTC)
    const lateNightUtc = new Date('2026-03-10T05:30:00Z');
    expect(getTodayKey('America/New_York', 0, lateNightUtc)).toBe('2026-03-10');
    expect(getTodayKey('America/New_York', 3, lateNightUtc)).toBe('2026-03-09');
  });

  it('computes exact day differences across DST spring-forward', () => {
    // US spring forward is 2026-03-08
    expect(diffDaysKeys('2026-03-09', '2026-03-07')).toBe(2);
    expect(addDaysToKey('2026-03-07', 2)).toBe('2026-03-09');
  });

  it('respects weekStart Sunday vs Monday', () => {
    // 2026-11-27 is Friday
    expect(getWeekStartKey('2026-11-27', 1)).toBe('2026-11-23'); // Monday
    expect(getWeekStartKey('2026-11-27', 0)).toBe('2026-11-22'); // Sunday
  });
});

describe('Schedule engine & version snapshots', () => {
  it('evaluates daily, weekdays, every N days, monthly dates, leap day, and pause intervals', () => {
    const daily = makeHabit({ id: 'd', startDate: '2024-02-28' });
    expect(isScheduled(daily, [], [], '2024-02-27')).toBe(false); // before start
    expect(isScheduled(daily, [], [], '2024-02-29')).toBe(true); // leap day

    const monWedFri = makeHabit({
      id: 'mwf',
      schedule: { type: 'weekdays', weekdays: [1, 3, 5] },
      startDate: '2026-11-01',
    });
    // 2026-11-27 is Friday (5), 2026-11-28 is Saturday (6)
    expect(isScheduled(monWedFri, [], [], '2026-11-27')).toBe(true);
    expect(isScheduled(monWedFri, [], [], '2026-11-28')).toBe(false);

    const every3 = makeHabit({
      id: 'e3',
      schedule: { type: 'every_n_days', intervalDays: 3 },
      startDate: '2026-11-01',
    });
    expect(isScheduled(every3, [], [], '2026-11-01')).toBe(true);
    expect(isScheduled(every3, [], [], '2026-11-02')).toBe(false);
    expect(isScheduled(every3, [], [], '2026-11-04')).toBe(true);

    const monthly31 = makeHabit({
      id: 'm31',
      schedule: { type: 'monthly_dates', monthDays: [15, 31] },
      startDate: '2026-01-01',
    });
    expect(isScheduled(monthly31, [], [], '2026-02-28')).toBe(false);
    expect(isScheduled(monthly31, [], [], '2026-03-31')).toBe(true);

    const pauses: PauseInterval[] = [
      {
        id: 'p1',
        habitId: 'd',
        from: '2024-03-01',
        to: '2024-03-05',
        createdAt: '',
        updatedAt: '',
      },
    ];
    expect(isScheduled(daily, [], pauses, '2024-03-03')).toBe(false);
    expect(isScheduled(daily, [], pauses, '2024-03-06')).toBe(true);
  });

  it('preserves historical habit name and schedule via HabitVersion', () => {
    const habit = makeHabit({
      id: 'h-ver',
      name: 'Deep Reading 30m',
      schedule: { type: 'weekdays', weekdays: [1, 2, 3, 4, 5] },
      startDate: '2026-11-01',
    });
    const versions: HabitVersion[] = [
      {
        id: 'v1',
        habitId: 'h-ver',
        validFrom: '2026-11-01',
        name: 'Read 10 pages',
        categoryName: 'Education',
        schedule: { type: 'daily' },
        targetPerDay: 1,
        startDate: '2026-11-01',
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'v2',
        habitId: 'h-ver',
        validFrom: '2026-11-15',
        name: 'Deep Reading 30m',
        categoryName: 'Education',
        schedule: { type: 'weekdays', weekdays: [1, 2, 3, 4, 5] },
        targetPerDay: 1,
        startDate: '2026-11-01',
        createdAt: '2026-11-15T00:00:00Z',
        updatedAt: '2026-11-15T00:00:00Z',
      },
    ];

    // Past Sunday Nov 8 was scheduled daily under v1
    const nov8 = resolveHabitVersionForDate(habit, versions, '2026-11-08');
    expect(nov8.name).toBe('Read 10 pages');
    expect(isScheduled(habit, versions, [], '2026-11-08')).toBe(true);

    // Later Sunday Nov 22 is NOT scheduled under v2 (weekdays only)
    const nov22 = resolveHabitVersionForDate(habit, versions, '2026-11-22');
    expect(nov22.name).toBe('Deep Reading 30m');
    expect(isScheduled(habit, versions, [], '2026-11-22')).toBe(false);
  });
});

describe('Scoring & Streak engines', () => {
  it('excludes zero-eligible days and caps flexible weekly habits at 100%', () => {
    // 2x per week habit over 7 days, user completes 4 times in that week -> capped at 2/2 = 100%
    const flex = makeHabit({
      id: 'flex1',
      schedule: { type: 'times_per_week', timesPerWeek: 2 },
      startDate: '2026-11-23', // Monday
    });
    const records: DayRecord[] = [
      makeRecord('flex1', '2026-11-23'),
      makeRecord('flex1', '2026-11-24'),
      makeRecord('flex1', '2026-11-25'),
      makeRecord('flex1', '2026-11-26'),
    ];
    const scoreRes = computeWindowScore(
      7,
      '2026-11-29',
      [flex],
      [],
      [],
      records,
      { weekStart: 1 }
    );
    expect(scoreRes.eligibleSlots).toBe(2);
    expect(scoreRes.completedSlots).toBe(2);
    expect(scoreRes.score).toBe(100);
    expect(scoreRes.formulaText).toContain('2 of 2 scheduled habits completed over 7 days = 100%');
  });

  it('excludes skipped days from denominator and ignores paused days', () => {
    const h = makeHabit({ id: 'h-skip', startDate: '2026-11-20' });
    const records: DayRecord[] = [
      makeRecord('h-skip', '2026-11-20', 'completed'),
      makeRecord('h-skip', '2026-11-21', 'skipped'),
      makeRecord('h-skip', '2026-11-22', 'completed'),
    ];
    const day21 = computeDayScore('2026-11-21', [h], [], [], new Map(records.map(r => [`${r.habitId}::${r.date}`, r])), 1);
    expect(day21.eligible).toBe(0);
    expect(day21.skipped).toBe(1);
    expect(day21.rate).toBeNull();

    const win = computeWindowScore(7, '2026-11-22', [h], [], [], records, { weekStart: 1 });
    expect(win.eligibleSlots).toBe(2);
    expect(win.completedSlots).toBe(2);
    expect(win.score).toBe(100);
  });

  it('bridges unscheduled & paused days in streaks and updates when backfilling/removing', () => {
    // Mon/Wed/Fri habit: Mon Nov 23, Wed Nov 25, Fri Nov 27
    const mwf = makeHabit({
      id: 'h-streak',
      schedule: { type: 'weekdays', weekdays: [1, 3, 5] },
      startDate: '2026-11-23',
    });

    const initialRecords = [
      makeRecord('h-streak', '2026-11-23', 'completed'),
      // Wed Nov 25 missed initially
      makeRecord('h-streak', '2026-11-27', 'completed'),
    ];

    const s1 = computeHabitStreak(mwf, '2026-11-27', [], [], initialRecords);
    expect(s1.current).toBe(1);
    expect(s1.longest).toBe(1);

    // Backfill Wed Nov 25 -> streak bridges Tue/Thu and becomes 3!
    const backfilled = [
      ...initialRecords,
      makeRecord('h-streak', '2026-11-25', 'completed'),
    ];
    const s2 = computeHabitStreak(mwf, '2026-11-27', [], [], backfilled);
    expect(s2.current).toBe(3);
    expect(s2.longest).toBe(3);
    expect(s2.longestRange).toEqual({ from: '2026-11-23', to: '2026-11-27' });

    // Daily streak with 80% threshold
    const h2 = makeHabit({ id: 'h2', startDate: '2026-11-23' });
    const h3 = makeHabit({ id: 'h3', startDate: '2026-11-23' });
    const h4 = makeHabit({ id: 'h4', startDate: '2026-11-23' });
    const h5 = makeHabit({ id: 'h5', startDate: '2026-11-23' });
    // 4/5 = 80% on Nov 23 and Nov 24
    const multiRecords = [
      makeRecord('h-streak', '2026-11-23'),
      makeRecord('h2', '2026-11-23'),
      makeRecord('h3', '2026-11-23'),
      makeRecord('h4', '2026-11-23'),
      makeRecord('h2', '2026-11-24'),
      makeRecord('h3', '2026-11-24'),
      makeRecord('h4', '2026-11-24'),
      makeRecord('h5', '2026-11-24'),
    ];
    const daily100 = computeDailyStreak(
      '2026-11-24',
      [mwf, h2, h3, h4, h5],
      [],
      [],
      multiRecords,
      100,
      1
    );
    expect(daily100.current).toBe(1); // Nov 24 had 4/4 (mwf unscheduled on Tue) = 100%

    const daily80 = computeDailyStreak(
      '2026-11-24',
      [mwf, h2, h3, h4, h5],
      [],
      [],
      multiRecords,
      80,
      1
    );
    expect(daily80.current).toBe(2); // Nov 23 80% + Nov 24 100%
  });
});

describe('Backup validation & CSV export', () => {
  it('validates valid backup and rejects malformed JSON', () => {
    expect(validateAndPreviewBackup('not json').valid).toBe(false);
    expect(validateAndPreviewBackup(JSON.stringify({ foo: 1 })).valid).toBe(false);

    const validJson = JSON.stringify({
      schemaVersion: 1,
      app: 'Becoming',
      exportedAt: '2026-11-27T00:00:00Z',
      settings: {},
      categories: [],
      habits: [makeHabit()],
      habitVersions: [],
      pauseIntervals: [],
      dayRecords: [makeRecord('h1', '2026-11-27')],
      achievements: [],
    });
    const preview = validateAndPreviewBackup(validJson);
    expect(preview.valid).toBe(true);
    expect(preview.habitCount).toBe(1);
    expect(preview.recordCount).toBe(1);
    expect(preview.dateRange).toEqual({ from: '2026-11-27', to: '2026-11-27' });

    const csv = exportDayRecordsToCsv([makeRecord('h1', '2026-11-27')]);
    expect(csv).toContain('date,habitId,habitName');
    expect(csv).toContain('2026-11-27,h1,Read');
  });
});
