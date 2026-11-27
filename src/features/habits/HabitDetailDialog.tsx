import React, { useMemo } from 'react';
import { Flame, Calendar as CalendarIcon, CheckCircle2 } from 'lucide-react';
import type { Habit } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { addDaysToKey, enumerateDayKeys, formatShortDate } from '../../lib/dates';
import { formatScheduleSummary, isScheduled } from '../../lib/schedule';
import { buildRecordMap, computeHabitConsistencyRankings } from '../../lib/scoring';
import { computeHabitStreak } from '../../lib/streaks';
import { ProgressRing } from '../../components/charts';
import { SheetOrDialog } from '../../components/ui/ModalAndSheet';
import { Button } from '../../components/ui';

export function HabitDetailDialog({
  habit,
  open,
  onClose,
  onEdit,
}: {
  habit: Habit | null;
  open: boolean;
  onClose: () => void;
  onEdit: (habit: Habit) => void;
}) {
  const todayKey = useAppStore((s) => s.todayKey);
  const habitVersions = useAppStore((s) => s.habitVersions);
  const pauseIntervals = useAppStore((s) => s.pauseIntervals);
  const dayRecords = useAppStore((s) => s.dayRecords);
  const weekStart = useAppStore((s) => s.settings.weekStart);

  const metrics = useMemo(() => {
    if (!habit) return null;
    const from30 = addDaysToKey(todayKey, -29);
    const rank = computeHabitConsistencyRankings(
      from30,
      todayKey,
      [habit],
      habitVersions,
      pauseIntervals,
      dayRecords,
      weekStart
    )[0];
    const streak = computeHabitStreak(
      habit,
      todayKey,
      habitVersions,
      pauseIntervals,
      dayRecords
    );
    const recMap = buildRecordMap(dayRecords);
    const days35 = enumerateDayKeys(addDaysToKey(todayKey, -34), todayKey).map(
      (d) => {
        const rec = recMap.get(`${habit.id}::${d}`);
        const scheduled = isScheduled(habit, habitVersions, pauseIntervals, d);
        return {
          date: d,
          scheduled,
          status: rec?.status ?? 'none',
          note: rec?.note ?? '',
        };
      }
    );

    const recentNotes = [...days35]
      .reverse()
      .filter((d) => d.status !== 'none' || d.note)
      .slice(0, 7);

    return { rank, streak, days35, recentNotes };
  }, [habit, todayKey, habitVersions, pauseIntervals, dayRecords, weekStart]);

  if (!habit || !metrics) return null;

  const rate = metrics.rank?.rate ?? 0;

  return (
    <SheetOrDialog
      open={open}
      onClose={onClose}
      title={habit.name}
      subtitle={`${habit.categoryName} · ${formatScheduleSummary(
        habit.schedule,
        weekStart
      )}`}
      maxWidth="max-w-xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            onClick={() => {
              onClose();
              onEdit(habit);
            }}
          >
            Edit habit
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {habit.description && (
          <p className="text-[14px] text-[var(--text-muted)]">
            {habit.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-6 rounded-[14px] border border-[var(--border)] bg-[var(--bg-soft)] p-4">
          <ProgressRing percentage={metrics.rank?.rate ?? 0} size={96} strokeWidth={8}>
            <span className="font-display text-[20px] font-bold tabular-nums text-[var(--text)]">
              {metrics.rank?.rate !== null ? `${rate}%` : '—'}
            </span>
          </ProgressRing>

          <div className="grid flex-1 grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
                <Flame className="h-3.5 w-3.5 text-[var(--accent-deep)]" strokeWidth={1.75} />
                Current streak
              </div>
              <p className="mt-0.5 font-display text-[22px] font-semibold tabular-nums">
                {metrics.streak.current}d
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-deep)]" strokeWidth={1.75} />
                Longest streak
              </div>
              <p className="mt-0.5 font-display text-[22px] font-semibold tabular-nums">
                {metrics.streak.longest}d
              </p>
              {metrics.streak.longestRange && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  {formatShortDate(metrics.streak.longestRange.from)} –{' '}
                  {formatShortDate(metrics.streak.longestRange.to)}
                </p>
              )}
            </div>
            <div className="col-span-2 text-[13px] text-[var(--text-muted)] tabular-nums">
              30-day tally: {metrics.rank?.completedDays ?? 0} of{' '}
              {metrics.rank?.eligibleDays ?? 0} scheduled occurrences
            </div>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between text-[13px]">
            <span className="font-medium text-[var(--text)]">
              Last 35 days
            </span>
            <span className="text-[12px] text-[var(--text-muted)]">
              Completed · Skipped · Unscheduled
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {metrics.days35.map((d) => {
              let bg = 'bg-[var(--bg-soft)] border-[var(--border)]';
              if (d.status === 'completed') {
                bg = 'bg-[var(--accent-deep)] border-[var(--accent-deep)]';
              } else if (d.status === 'skipped') {
                bg = 'bg-[var(--accent-soft)]/50 border-[var(--accent-soft)]';
              } else if (!d.scheduled) {
                bg = 'bg-transparent border-[var(--border)]/60 opacity-45';
              }
              return (
                <div
                  key={d.date}
                  title={`${formatShortDate(d.date)}: ${
                    d.status !== 'none'
                      ? d.status
                      : d.scheduled
                        ? 'not logged'
                        : 'unscheduled'
                  }`}
                  className={`flex h-8 items-center justify-center rounded-[8px] border text-[11px] tabular-nums ${bg} ${
                    d.status === 'completed'
                      ? 'text-white dark:text-[#111713] font-medium'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {Number(d.date.slice(8))}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-[var(--text)]">
            <CalendarIcon className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.75} />
            Recent activity
          </h3>
          {metrics.recentNotes.length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">
              No recent logged entries yet.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)]">
              {metrics.recentNotes.map((item) => (
                <li
                  key={item.date}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[var(--text)]">
                      {formatShortDate(item.date)}
                    </span>
                    {item.note && (
                      <p className="truncate text-[12px] text-[var(--text-muted)]">
                        {item.note}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 capitalize text-[var(--text-muted)]">
                    {item.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </SheetOrDialog>
  );
}
