import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  SkipForward,
  X,
} from 'lucide-react';
import type { DayKey, DayRecordStatus } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import {
  addDaysToKey,
  addMonthsToKey,
  enumerateDayKeys,
  formatDayHeader,
  formatMonthYear,
  formatShortDate,
  getDaysInMonth,
  getMonthKey,
  getWeekdayOfKey,
  getWeekdayShortLabel,
} from '../../lib/dates';
import { isScheduled, resolveHabitVersionForDate } from '../../lib/schedule';
import {
  buildRecordMap,
  computeDayScore,
  computeRangeScore,
} from '../../lib/scoring';
import { AppBlurText, AppFadeContent } from '../../components/motion';
import {
  Button,
  Card,
  EmptyState,
  Segmented,
  Select,
  TextArea,
} from '../../components/ui';
import { SheetOrDialog } from '../../components/ui/ModalAndSheet';

function getHeatmapLevel(rate: number | null, eligible: number): number {
  if (eligible === 0 || rate === null) return 0; // unscheduled / neutral
  if (rate === 0) return 1;
  if (rate < 45) return 2;
  if (rate < 75) return 3;
  if (rate < 100) return 4;
  return 5;
}

export function HistoryScreen() {
  const habits = useAppStore((s) => s.habits);
  const habitVersions = useAppStore((s) => s.habitVersions);
  const pauseIntervals = useAppStore((s) => s.pauseIntervals);
  const dayRecords = useAppStore((s) => s.dayRecords);
  const todayKey = useAppStore((s) => s.todayKey);
  const weekStart = useAppStore((s) => s.settings.weekStart);
  const updateDayRecord = useAppStore((s) => s.updateDayRecord);

  const [monthCursor, setMonthCursor] = useState<DayKey>(
    `${todayKey.slice(0, 7)}-01`
  );
  const [selectedHabitId, setSelectedHabitId] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [activeDayKey, setActiveDayKey] = useState<DayKey | null>(null);

  const touchStartX = useRef<number | null>(null);

  const monthKey = getMonthKey(monthCursor);
  const [yearNum, monthNum] = monthKey.split('-').map(Number);
  const daysInMonth = getDaysInMonth(yearNum, monthNum);
  const monthStartKey = `${monthKey}-01`;
  const monthEndKey = `${monthKey}-${String(daysInMonth).padStart(2, '0')}`;

  const filteredHabits = useMemo(() => {
    if (selectedHabitId === 'all') return habits;
    return habits.filter((h) => h.id === selectedHabitId);
  }, [habits, selectedHabitId]);

  const recordMap = useMemo(() => buildRecordMap(dayRecords), [dayRecords]);

  const monthDays = useMemo(() => {
    return enumerateDayKeys(monthStartKey, monthEndKey).map((d) => {
      const isFuture = d > todayKey;
      if (isFuture) {
        return {
          date: d,
          isFuture: true,
          eligible: 0,
          completed: 0,
          rate: null as number | null,
          level: 0,
        };
      }
      const summary = computeDayScore(
        d,
        filteredHabits,
        habitVersions,
        pauseIntervals,
        recordMap,
        weekStart
      );
      return {
        date: d,
        isFuture: false,
        eligible: summary.eligible,
        completed: summary.completed,
        rate: summary.rate,
        level: getHeatmapLevel(summary.rate, summary.eligible),
      };
    });
  }, [
    monthStartKey,
    monthEndKey,
    todayKey,
    filteredHabits,
    habitVersions,
    pauseIntervals,
    recordMap,
    weekStart,
  ]);

  const monthSummary = useMemo(() => {
    const cappedEnd = monthEndKey > todayKey ? todayKey : monthEndKey;
    if (monthStartKey > todayKey) {
      return { score: null, completedSlots: 0, eligibleSlots: 0, activeDaysCount: 0 };
    }
    return computeRangeScore(
      monthStartKey,
      cappedEnd,
      filteredHabits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      weekStart
    );
  }, [
    monthStartKey,
    monthEndKey,
    todayKey,
    filteredHabits,
    habitVersions,
    pauseIntervals,
    dayRecords,
    weekStart,
  ]);

  const leadingEmptyCells = useMemo(() => {
    const firstDow = getWeekdayOfKey(monthStartKey);
    return (firstDow - weekStart + 7) % 7;
  }, [monthStartKey, weekStart]);

  const weekdayHeaders = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) =>
      getWeekdayShortLabel((weekStart + i) % 7)
    );
  }, [weekStart]);

  const recentDaysList = useMemo(() => {
    const start = addDaysToKey(todayKey, -29);
    return enumerateDayKeys(start, todayKey)
      .reverse()
      .map((d) => {
        const s = computeDayScore(
          d,
          filteredHabits,
          habitVersions,
          pauseIntervals,
          recordMap,
          weekStart
        );
        return s;
      });
  }, [todayKey, filteredHabits, habitVersions, pauseIntervals, recordMap, weekStart]);

  const activeDayItems = useMemo(() => {
    if (!activeDayKey) return [];
    const items: Array<{
      habitId: string;
      name: string;
      categoryName: string;
      target: number;
      scheduled: boolean;
      status: DayRecordStatus;
      count: number;
      note: string;
      edited: boolean;
    }> = [];

    for (const h of habits) {
      const rec = recordMap.get(`${h.id}::${activeDayKey}`);
      const eff = resolveHabitVersionForDate(h, habitVersions, activeDayKey);
      const scheduled = isScheduled(
        h,
        habitVersions,
        pauseIntervals,
        activeDayKey
      );
      if (!scheduled && !rec) continue;

      items.push({
        habitId: h.id,
        name: rec?.snapshot?.name ?? eff.name,
        categoryName: rec?.snapshot?.categoryName ?? eff.categoryName,
        target: rec?.snapshot?.target ?? eff.targetPerDay,
        scheduled: rec?.snapshot?.scheduled ?? scheduled,
        status: rec?.status ?? 'none',
        count: rec?.count ?? 0,
        note: rec?.note ?? '',
        edited: Boolean(rec?.edited),
      });
    }
    return items;
  }, [activeDayKey, habits, recordMap, habitVersions, pauseIntervals]);

  const activeDaySummary = useMemo(() => {
    if (!activeDayKey) return null;
    return computeDayScore(
      activeDayKey,
      habits,
      habitVersions,
      pauseIntervals,
      recordMap,
      weekStart
    );
  }, [activeDayKey, habits, habitVersions, pauseIntervals, recordMap, weekStart]);

  const levelCellStyle = (level: number, isFuture: boolean): string => {
    if (isFuture) {
      return 'border-transparent bg-transparent text-[var(--text-muted)]/40 cursor-default';
    }
    switch (level) {
      case 0:
        return 'border-[var(--border)]/70 bg-transparent text-[var(--text-muted)]';
      case 1:
        return 'border-[var(--border)] bg-[var(--bg-soft)] text-[var(--text)]';
      case 2:
        return 'border-[var(--accent-soft)]/50 bg-[var(--accent-soft)]/35 text-[var(--text)]';
      case 3:
        return 'border-[var(--accent-soft)] bg-[var(--accent-soft)]/70 text-[var(--text)]';
      case 4:
        return 'border-[var(--accent)] bg-[var(--accent)] text-white dark:text-[#111713]';
      case 5:
      default:
        return 'border-[var(--accent-deep)] bg-[var(--accent-deep)] text-white dark:text-[#111713]';
    }
  };

  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[var(--text-muted)]">
            Immutable daily snapshots
          </p>
          <AppBlurText
            text="History"
            as="h1"
            className="font-display text-[26px] font-semibold leading-[1.15] text-[var(--text)] sm:text-[32px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-48">
            <Select
              aria-label="Filter history by habit"
              value={selectedHabitId}
              onChange={(e) => setSelectedHabitId(e.target.value)}
              options={[
                { value: 'all', label: 'All habits' },
                ...habits
                  .filter((h) => h.status !== 'deleted')
                  .map((h) => ({ value: h.id, label: h.name })),
              ]}
            />
          </div>
          <Segmented
            ariaLabel="History view mode"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'calendar', label: 'Calendar' },
              { value: 'list', label: 'Recent days' },
            ]}
          />
        </div>
      </header>

      <AppFadeContent effect="fade" duration={0.45}>
        {habits.length === 0 ? (
          <EmptyState
            title="No history recorded yet"
            description="Your calendar heatmap and daily snapshots will populate as soon as you begin logging habits."
            icon={<CalendarIcon className="h-5 w-5" strokeWidth={1.75} />}
          />
        ) : viewMode === 'calendar' ? (
          <div className="flex flex-col gap-5">
            {/* Monthly summary strip */}
            <Card className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[13px] text-[var(--text-muted)]">
                  {formatMonthYear(monthKey)} summary
                </p>
                <p className="mt-0.5 font-display text-[24px] font-bold tabular-nums text-[var(--text)]">
                  {monthSummary.score !== null ? `${monthSummary.score}%` : '—'}
                </p>
                <p className="text-[13px] tabular-nums text-[var(--text-muted)]">
                  {monthSummary.completedSlots} of {monthSummary.eligibleSlots}{' '}
                  scheduled completions · {monthSummary.activeDaysCount} active days
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setMonthCursor(addMonthsToKey(monthCursor, -1))
                  }
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setMonthCursor(`${todayKey.slice(0, 7)}-01`)}
                >
                  Today
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setMonthCursor(addMonthsToKey(monthCursor, 1))
                  }
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              </div>
            </Card>

            {/* Calendar Grid */}
            <Card
              padding="p-3 sm:p-6"
              className="select-none"
            >
              <div
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  if (touchStartX.current === null) return;
                  const dx =
                    (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
                  touchStartX.current = null;
                  if (dx > 50) setMonthCursor(addMonthsToKey(monthCursor, -1));
                  else if (dx < -50)
                    setMonthCursor(addMonthsToKey(monthCursor, 1));
                }}
              >
                <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[12px] font-medium text-[var(--text-muted)]">
                  {weekdayHeaders.map((w) => (
                    <div key={w} className="py-1">
                      {w}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
                    <div key={`empty-${idx}`} aria-hidden="true" />
                  ))}

                  {monthDays.map((day) => {
                    const isToday = day.date === todayKey;
                    const dayNum = Number(day.date.slice(8));
                    return (
                      <button
                        key={day.date}
                        type="button"
                        disabled={day.isFuture}
                        onClick={() => setActiveDayKey(day.date)}
                        aria-label={`${formatShortDate(day.date)}: ${
                          day.isFuture
                            ? 'future day'
                            : day.eligible === 0
                              ? 'no scheduled habits'
                              : `${day.completed} of ${day.eligible} completed`
                        }`}
                        className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-[12px] border text-[13px] font-medium tabular-nums transition-transform active:scale-95 sm:min-h-[54px] ${levelCellStyle(
                          day.level,
                          day.isFuture
                        )} ${
                          isToday
                            ? 'ring-2 ring-[var(--accent-deep)] ring-offset-1 ring-offset-[var(--card)]'
                            : ''
                        } ${day.isFuture ? '' : 'cursor-pointer'}`}
                      >
                        <span>{dayNum}</span>
                        {!day.isFuture && day.eligible === 0 && (
                          <span
                            aria-hidden="true"
                            className="mt-0.5 h-1 w-1 rounded-full bg-[var(--text-muted)]/50"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-[12px] text-[var(--text-muted)]">
                  <span>Tap any past or current day to inspect or backfill</span>
                  <div className="flex items-center gap-2">
                    <span>Rest</span>
                    <span
                      aria-hidden="true"
                      className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border border-[var(--border)]"
                    >
                      <span className="h-1 w-1 rounded-full bg-[var(--text-muted)]" />
                    </span>
                    <span>0%</span>
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <span
                        key={lvl}
                        aria-hidden="true"
                        className={`inline-block h-4 w-4 rounded-[4px] border ${levelCellStyle(
                          lvl,
                          false
                        )}`}
                      />
                    ))}
                    <span>100%</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        ) : (
          <Card padding="p-0 overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
              <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--text)]">
                <List className="h-4 w-4 text-[var(--accent-deep)]" strokeWidth={1.75} />
                Last 30 days
              </div>
              <span className="text-[12px] text-[var(--text-muted)]">
                Tap a day to edit
              </span>
            </div>
            <ul className="divide-y divide-[var(--border)]">
              {recentDaysList.map((d) => (
                <li key={d.date}>
                  <button
                    type="button"
                    onClick={() => setActiveDayKey(d.date)}
                    className="flex min-h-[52px] w-full items-center justify-between gap-4 px-5 py-3 text-left hover:bg-[var(--bg-soft)]/70 cursor-pointer"
                  >
                    <div>
                      <p className="text-[14px] font-medium text-[var(--text)]">
                        {formatDayHeader(d.date)}
                      </p>
                      <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                        {d.eligible === 0
                          ? 'No habits scheduled'
                          : `${d.completed} of ${d.eligible} completed`}
                      </p>
                    </div>
                    <span className="font-display text-[16px] font-semibold tabular-nums text-[var(--accent-deep)]">
                      {d.rate !== null ? `${d.rate}%` : '—'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </AppFadeContent>

      {/* Day Detail / Backfill Sheet */}
      <DayDetailSheet
        dayKey={activeDayKey}
        onClose={() => setActiveDayKey(null)}
        summaryRate={activeDaySummary?.rate ?? null}
        summaryText={
          activeDaySummary
            ? `${activeDaySummary.completed} of ${activeDaySummary.eligible} completed`
            : ''
        }
        items={activeDayItems}
        todayKey={todayKey}
        onSaveItem={async (habitId, status, count, note) => {
          if (!activeDayKey) return;
          await updateDayRecord(
            habitId,
            activeDayKey,
            status,
            count,
            note,
            activeDayKey < todayKey
          );
        }}
      />
    </div>
  );
}

function DayDetailSheet({
  dayKey,
  onClose,
  summaryRate,
  summaryText,
  items,
  todayKey,
  onSaveItem,
}: {
  dayKey: DayKey | null;
  onClose: () => void;
  summaryRate: number | null;
  summaryText: string;
  items: Array<{
    habitId: string;
    name: string;
    categoryName: string;
    target: number;
    scheduled: boolean;
    status: DayRecordStatus;
    count: number;
    note: string;
    edited: boolean;
  }>;
  todayKey: DayKey;
  onSaveItem: (
    habitId: string,
    status: DayRecordStatus,
    count: number,
    note: string
  ) => Promise<void>;
}) {
  const [editingNoteHabitId, setEditingNoteHabitId] = useState<string | null>(
    null
  );
  const [noteDraft, setNoteDraft] = useState('');

  if (!dayKey) return null;

  const isPastDay = dayKey < todayKey;

  return (
    <SheetOrDialog
      open={Boolean(dayKey)}
      onClose={onClose}
      title={formatDayHeader(dayKey)}
      subtitle={
        summaryRate !== null
          ? `${summaryRate}% consistency · ${summaryText}`
          : 'No habits scheduled on this date'
      }
      maxWidth="max-w-xl"
      footer={
        <div className="flex justify-end">
          <Button onClick={onClose}>Done</Button>
        </div>
      }
    >
      {items.length === 0 ? (
        <p className="text-[14px] text-[var(--text-muted)]">
          No habits were active or recorded on this day.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((item) => {
            const isCompleted = item.status === 'completed';
            const isSkipped = item.status === 'skipped';
            const editingNote = editingNoteHabitId === item.habitId;

            return (
              <div
                key={item.habitId}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[15px] font-medium text-[var(--text)]">
                        {item.name}
                      </p>
                      {item.edited && (
                        <span className="text-[11px] font-medium text-[var(--text-muted)]">
                          · Edited
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {item.categoryName} ·{' '}
                      {isCompleted
                        ? `Completed (${item.count}/${item.target})`
                        : isSkipped
                          ? 'Skipped'
                          : 'Not completed'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveItem(
                          item.habitId,
                          isCompleted ? 'none' : 'completed',
                          isCompleted ? 0 : item.target,
                          item.note
                        )
                      }
                      aria-label={`Mark ${item.name} ${
                        isCompleted ? 'incomplete' : 'completed'
                      }`}
                      className={`flex h-9 items-center gap-1 rounded-[9px] border px-2.5 text-[12px] font-medium cursor-pointer ${
                        isCompleted
                          ? 'border-[var(--accent-deep)] bg-[var(--accent-deep)] text-white dark:text-[#111713]'
                          : 'border-[var(--border)] bg-[var(--card)] text-[var(--text)]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      Done
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveItem(
                          item.habitId,
                          isSkipped ? 'none' : 'skipped',
                          0,
                          item.note
                        )
                      }
                      aria-label={`Mark ${item.name} skipped`}
                      className={`flex h-9 items-center gap-1 rounded-[9px] border px-2.5 text-[12px] font-medium cursor-pointer ${
                        isSkipped
                          ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)]/50 text-[var(--text)]'
                          : 'border-[var(--border)] bg-[var(--card)] text-[var(--text-muted)]'
                      }`}
                    >
                      <SkipForward className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Skip
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteHabitId(editingNote ? null : item.habitId);
                        setNoteDraft(item.note);
                      }}
                      className="flex h-9 items-center rounded-[9px] border border-[var(--border)] bg-[var(--card)] px-2.5 text-[12px] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      {item.note ? 'Edit note' : 'Note'}
                    </button>
                  </div>
                </div>

                {item.note && !editingNote && (
                  <p className="mt-2 text-[13px] text-[var(--text-muted)]">
                    “{item.note}”
                  </p>
                )}

                {editingNote && (
                  <div className="mt-3 flex flex-col gap-2">
                    <TextArea
                      label={isPastDay ? 'Backfill note' : 'Day note'}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Optional context for this day"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setEditingNoteHabitId(null)}
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={async () => {
                          await onSaveItem(
                            item.habitId,
                            item.status,
                            item.count,
                            noteDraft.trim()
                          );
                          setEditingNoteHabitId(null);
                        }}
                      >
                        Save note
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SheetOrDialog>
  );
}
