import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  Layers,
  Minus,
  MoreHorizontal,
  Pause,
  Pencil,
  Plus,
  SkipForward,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { DayRecord, Habit } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import {
  formatDayHeader,
  getGreetingForHour,
  getLocalHourInTimezone,
} from '../../lib/dates';
import {
  formatScheduleSummary,
  isScheduled,
  resolveHabitVersionForDate,
} from '../../lib/schedule';
import {
  buildRecordMap,
  computeDayScore,
  getWeeklyCompletionsCount,
} from '../../lib/scoring';
import { computeDailyStreak, computeHabitStreak } from '../../lib/streaks';
import {
  AppAnimatedContent,
  AppAuroraBackdrop,
  AppBlurText,
  AppCountUp,
  AppMagnet,
  AppRotatingText,
  AppSplitText,
  ClickSparkRaw,
  useAppMotion,
} from '../../components/motion';
import type { ClickSparkHandle } from '../../reactbits/ClickSpark/ClickSpark';
import AnimatedList from '../../reactbits/AnimatedList/AnimatedList';
import { ProgressRing } from '../../components/charts';
import { Button, Card, EmptyState, Skeleton } from '../../components/ui';
import { ConfirmDialog } from '../../components/ui/ModalAndSheet';

interface ChecklistRowItem {
  habit: Habit;
  record: DayRecord | undefined;
  target: number;
  count: number;
  streak: number;
  scheduleLabel: string;
  group: 'todo' | 'done' | 'skipped';
  noteTag?: string;
}

export function TodayScreen({
  resolvedTheme,
  onOpenCreateHabit,
  onOpenEditHabit,
  onOpenManager,
  onOpenHabitDetail,
  onOpenAchievements,
}: {
  resolvedTheme: 'light' | 'dark';
  onOpenCreateHabit: () => void;
  onOpenEditHabit: (h: Habit) => void;
  onOpenManager: () => void;
  onOpenHabitDetail: (h: Habit) => void;
  onOpenAchievements: () => void;
}) {
  const loading = useAppStore((s) => s.loading);
  const habits = useAppStore((s) => s.habits);
  const habitVersions = useAppStore((s) => s.habitVersions);
  const pauseIntervals = useAppStore((s) => s.pauseIntervals);
  const dayRecords = useAppStore((s) => s.dayRecords);
  const settings = useAppStore((s) => s.settings);
  const todayKey = useAppStore((s) => s.todayKey);

  const toggleHabitForDay = useAppStore((s) => s.toggleHabitForDay);
  const stepHabitCountForDay = useAppStore((s) => s.stepHabitCountForDay);
  const skipHabitForDay = useAppStore((s) => s.skipHabitForDay);
  const pauseHabit = useAppStore((s) => s.pauseHabit);
  const deleteHabit = useAppStore((s) => s.deleteHabit);

  const { isTouch, level } = useAppMotion();
  const isDark = resolvedTheme === 'dark';
  const sparkRef = useRef<ClickSparkHandle | null>(null);

  const [groupByCategory, setGroupByCategory] = useState(false);
  const [showSkippedGroup, setShowSkippedGroup] = useState(false);
  const [openMenuHabitId, setOpenMenuHabitId] = useState<string | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Habit | null>(null);
  const [auroraPaused, setAuroraPaused] = useState(false);

  const localHour = getLocalHourInTimezone(settings.timezone);
  const greeting = settings.name.trim()
    ? `${getGreetingForHour(localHour)}, ${settings.name.trim()}`
    : getGreetingForHour(localHour);

  const monogram = settings.name.trim()
    ? settings.name.trim().slice(0, 2).toUpperCase()
    : 'BC';

  const recordMap = useMemo(() => buildRecordMap(dayRecords), [dayRecords]);

  const daySummary = useMemo(
    () =>
      computeDayScore(
        todayKey,
        habits,
        habitVersions,
        pauseIntervals,
        recordMap,
        settings.weekStart
      ),
    [todayKey, habits, habitVersions, pauseIntervals, recordMap, settings.weekStart]
  );

  const dailyStreak = useMemo(
    () =>
      computeDailyStreak(
        todayKey,
        habits,
        habitVersions,
        pauseIntervals,
        dayRecords,
        settings.streakThreshold,
        settings.weekStart
      ),
    [
      todayKey,
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      settings.streakThreshold,
      settings.weekStart,
    ]
  );

  const { todoItems, doneItems, skippedItems } = useMemo(() => {
    const todo: ChecklistRowItem[] = [];
    const done: ChecklistRowItem[] = [];
    const skipped: ChecklistRowItem[] = [];

    const activeList = habits.filter((h) => h.status !== 'deleted' && h.status !== 'archived');

    for (const habit of activeList) {
      const rec = recordMap.get(`${habit.id}::${todayKey}`);
      const eff = resolveHabitVersionForDate(habit, habitVersions, todayKey);
      const scheduledToday = isScheduled(
        habit,
        habitVersions,
        pauseIntervals,
        todayKey
      );
      const streak = computeHabitStreak(
        habit,
        todayKey,
        habitVersions,
        pauseIntervals,
        dayRecords
      ).current;

      const base: Omit<ChecklistRowItem, 'group'> = {
        habit,
        record: rec,
        target: eff.targetPerDay,
        count: rec?.count ?? 0,
        streak,
        scheduleLabel: formatScheduleSummary(eff.schedule, settings.weekStart),
      };

      if (habit.status === 'paused' || !scheduledToday) {
        skipped.push({
          ...base,
          group: 'skipped',
          noteTag: habit.status === 'paused' ? 'Paused' : 'Not scheduled today',
        });
        continue;
      }

      if (rec?.status === 'skipped') {
        skipped.push({
          ...base,
          group: 'skipped',
          noteTag: 'Skipped today',
        });
        continue;
      }

      if (rec?.status === 'completed') {
        done.push({ ...base, group: 'done' });
        continue;
      }

      if (eff.schedule.type === 'times_per_week') {
        const weekCount = getWeeklyCompletionsCount(
          habit.id,
          todayKey,
          settings.weekStart,
          recordMap
        );
        if (weekCount >= eff.schedule.timesPerWeek) {
          skipped.push({
            ...base,
            group: 'skipped',
            noteTag: `Weekly goal met (${weekCount}/${eff.schedule.timesPerWeek})`,
          });
          continue;
        }
        todo.push({
          ...base,
          group: 'todo',
          noteTag: `${weekCount}/${eff.schedule.timesPerWeek} this week`,
        });
        continue;
      }

      todo.push({ ...base, group: 'todo' });
    }

    return { todoItems: todo, doneItems: done, skippedItems: skipped };
  }, [
    habits,
    recordMap,
    todayKey,
    habitVersions,
    pauseIntervals,
    dayRecords,
    settings.weekStart,
  ]);

  const progressPct = daySummary.rate ?? 0;
  const remainingCount = Math.max(0, daySummary.eligible - daySummary.completed);
  const allDoneToday =
    daySummary.eligible > 0 && daySummary.completed >= daySummary.eligible;

  const progressMessage = useMemo(() => {
    if (daySummary.eligible === 0) {
      return 'A quiet day is still a day.';
    }
    if (progressPct === 100) {
      return 'Every scheduled habit for today is complete.';
    }
    if (progressPct === 0) {
      return remainingCount === 1
        ? 'One habit scheduled today. Start gently.'
        : `${remainingCount} scheduled today. Begin with the smallest one.`;
    }
    if (progressPct < 50) {
      return `Off to a steady start · ${remainingCount} remaining.`;
    }
    return `${remainingCount} left. You have time.`;
  }, [daySummary.eligible, progressPct, remainingCount]);

  const handleToggle = async (habitId: string) => {
    const prevAllDone = allDoneToday;
    const res = await toggleHabitForDay(habitId, todayKey);
    if (
      res.completedNow &&
      !prevAllDone &&
      daySummary.completed + 1 >= daySummary.eligible &&
      level === 'full'
    ) {
      sparkRef.current?.spark();
    }
  };

  const handleStep = async (habitId: string, delta: 1 | -1) => {
    const prevAllDone = allDoneToday;
    const res = await stepHabitCountForDay(habitId, delta, todayKey);
    if (
      res.completedNow &&
      !prevAllDone &&
      daySummary.completed + 1 >= daySummary.eligible &&
      level === 'full'
    ) {
      sparkRef.current?.spark();
    }
  };

  const renderHabitRow = (item: ChecklistRowItem) => {
    const { habit, target, count, streak, scheduleLabel, group, noteTag } = item;
    const isDone = group === 'done';
    const isSkipped = group === 'skipped';
    const menuOpen = openMenuHabitId === habit.id;

    return (
      <div
        className={`relative flex w-full items-center justify-between gap-2 rounded-[14px] border px-2.5 py-2.5 transition-colors sm:gap-3 sm:px-3.5 sm:py-3 ${
          isDone
            ? 'border-[var(--border)] bg-[var(--bg-soft)]/70'
            : isSkipped
              ? 'border-[var(--border)]/70 bg-transparent opacity-75'
              : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--accent-soft)]'
        }`}
        onContextMenu={(e) => {
          e.preventDefault();
          void skipHabitForDay(habit.id, todayKey);
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
          {!isSkipped ? (
            <button
              type="button"
              role="checkbox"
              aria-checked={isDone}
              aria-label={
                isDone ? `Mark ${habit.name} not done` : `Complete ${habit.name}`
              }
              onClick={(e) => {
                e.stopPropagation();
                void handleToggle(habit.id);
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] cursor-pointer"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-[8px] border transition-colors ${
                  isDone
                    ? 'border-[var(--accent-deep)] bg-[var(--accent-deep)] text-[#FFFFFF] dark:text-[#111713]'
                    : 'border-[var(--accent-soft)] bg-transparent hover:border-[var(--accent-deep)]'
                }`}
              >
                {isDone && <Check className="h-4 w-4" strokeWidth={2.25} />}
              </span>
            </button>
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center text-[var(--text-muted)]">
              <SkipForward className="h-4 w-4" strokeWidth={1.75} />
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenHabitDetail(habit)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span
                className={`truncate text-[15px] font-medium ${
                  isDone
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text)]'
                }`}
              >
                {habit.name}
              </span>
              {isDone && (
                <span className="text-[11px] font-medium text-[var(--accent-deep)]">
                  Done
                </span>
              )}
            </div>
            <p className="truncate text-[12px] text-[var(--text-muted)]">
              {habit.categoryName} · {noteTag ?? scheduleLabel}
            </p>
          </button>
        </div>

        <div
          className="flex shrink-0 items-center gap-1 sm:gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {target > 1 && !isSkipped && (
            <div className="flex items-center gap-0.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg-soft)] px-1 py-0.5 sm:gap-1">
              <button
                type="button"
                onClick={() => void handleStep(habit.id, -1)}
                aria-label={`Decrease ${habit.name} count`}
                className="flex h-8 w-7 items-center justify-center rounded-[7px] text-[var(--text)] hover:bg-[var(--card)] cursor-pointer sm:w-8"
              >
                <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
              <span className="min-w-[30px] text-center text-[12px] font-medium tabular-nums text-[var(--text)] sm:min-w-[36px] sm:text-[13px]">
                {count}/{target}
              </span>
              <button
                type="button"
                onClick={() => void handleStep(habit.id, 1)}
                aria-label={`Increase ${habit.name} count`}
                className="flex h-8 w-7 items-center justify-center rounded-[7px] text-[var(--text)] hover:bg-[var(--card)] cursor-pointer sm:w-8"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {streak > 0 && (
            <span
              className="hidden items-center gap-1 text-[12px] font-medium tabular-nums text-[var(--text-muted)] sm:inline-flex"
              title={`${streak}-day habit streak`}
            >
              <Flame
                className="h-3.5 w-3.5 text-[var(--accent-deep)]"
                strokeWidth={1.75}
              />
              {streak}
            </span>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenuHabitId(menuOpen ? null : habit.id)
              }
              aria-label={`Actions for ${habit.name}`}
              aria-expanded={menuOpen}
              className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text)] cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-12 z-30 w-44 rounded-[12px] border border-[var(--border)] bg-[var(--card)] p-1.5 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuHabitId(null);
                    onOpenEditHabit(habit);
                  }}
                  className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text)] hover:bg-[var(--bg-soft)] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Edit habit
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuHabitId(null);
                    void skipHabitForDay(habit.id, todayKey);
                  }}
                  className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text)] hover:bg-[var(--bg-soft)] cursor-pointer"
                >
                  <SkipForward className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {item.record?.status === 'skipped'
                    ? 'Unskip today'
                    : 'Skip today'}
                </button>
                {habit.status === 'active' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenuHabitId(null);
                      void pauseHabit(habit.id, null);
                    }}
                    className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text)] hover:bg-[var(--bg-soft)] cursor-pointer"
                  >
                    <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Pause habit
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuHabitId(null);
                    onOpenHabitDetail(habit);
                  }}
                  className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text)] hover:bg-[var(--bg-soft)] cursor-pointer"
                >
                  <Flame className="h-3.5 w-3.5" strokeWidth={1.75} />
                  View details
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuHabitId(null);
                    setDeleteCandidate(habit);
                  }}
                  className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--danger)] hover:bg-[var(--bg-soft)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderCategoryGroupedTodo = () => {
    const groups = new Map<string, ChecklistRowItem[]>();
    for (const item of todoItems) {
      const list = groups.get(item.habit.categoryName) ?? [];
      list.push(item);
      groups.set(item.habit.categoryName, list);
    }
    return (
      <div className="flex flex-col gap-5">
        {Array.from(groups.entries()).map(([catName, items]) => (
          <div key={catName} className="flex flex-col gap-2">
            <h3 className="text-[12px] font-medium tracking-[0.02em] text-[var(--text-muted)]">
              {catName}
            </h3>
            <div className="flex flex-col gap-2">
              {items.map((it) => (
                <React.Fragment key={it.habit.id}>
                  {renderHabitRow(it)}
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div
      className="relative"
      onMouseLeave={() => setOpenMenuHabitId(null)}
      onScroll={() => setAuroraPaused(false)}
    >
      <AppAuroraBackdrop isDark={isDark} paused={auroraPaused} />

      <div className="relative z-10 mx-auto max-w-[1120px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--card)] font-display text-[14px] font-semibold text-[var(--accent-deep)]"
            >
              {monogram}
            </div>
            <div>
              <p className="text-[13px] font-medium text-[var(--text-muted)]">
                {formatDayHeader(todayKey)}
              </p>
              <AppBlurText
                text={greeting}
                as="h1"
                className="font-display text-[26px] font-semibold leading-[1.15] text-[var(--text)] sm:text-[32px]"
              />
              <div className="mt-1 min-h-[1.5rem] text-[13px] leading-snug text-[var(--text-muted)]">
                <AppRotatingText
                  stopAfterCycles={true}
                  texts={[
                    "Don't just track what you do. Measure who you're becoming.",
                    'Steady daily rhythm compounds.',
                    'Consistency is built in quiet repetitions.',
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              size="md"
              onClick={onOpenAchievements}
              aria-label="Open milestones and achievements"
            >
              <Award className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Milestones</span>
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={onOpenManager}
              aria-label="Manage habits"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Manage</span>
            </Button>
            <AppMagnet>
              <Button size="md" onClick={onOpenCreateHabit}>
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Add habit
              </Button>
            </AppMagnet>
          </div>
        </header>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
            <Skeleton className="h-56" />
            <div className="flex flex-col gap-3">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          </div>
        ) : (
          <AppAnimatedContent
            stagger={0.07}
            className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[340px_1fr]"
          >
            {/* Progress Card */}
            <Card className="lg:sticky lg:top-6">
              <ClickSparkRaw
                ref={sparkRef}
                sparkColor={['#596B54', '#879B83', '#B3C1AF']}
                sparkCount={8}
                sparkSize={10}
                sparkRadius={26}
                duration={450}
                shape="star"
                disabled={level !== 'full'}
              >
                <div className="flex items-center gap-5">
                  <ProgressRing
                    percentage={progressPct}
                    size={104}
                    strokeWidth={9}
                    pulse={allDoneToday}
                  >
                    <span className="font-display text-[24px] font-bold tabular-nums text-[var(--text)]">
                      <AppCountUp value={progressPct} suffix="%" />
                    </span>
                  </ProgressRing>

                  <div className="min-w-0 flex-1">
                    {allDoneToday ? (
                      <AppSplitText
                        text="Day complete"
                        tag="h2"
                        className="font-display text-[20px] font-semibold text-[var(--accent-deep)]"
                      />
                    ) : (
                      <h2 className="font-display text-[18px] font-semibold text-[var(--text)]">
                        Today&apos;s rhythm
                      </h2>
                    )}
                    <p className="mt-1 text-[14px] font-medium tabular-nums text-[var(--text)]">
                      {daySummary.completed} completed · {remainingCount} remaining
                    </p>
                    <p className="mt-1.5 text-[13px] leading-snug text-[var(--text-muted)]">
                      {progressMessage}
                    </p>
                  </div>
                </div>
              </ClickSparkRaw>

              <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-[13px]">
                <span className="text-[var(--text-muted)]">
                  Qualifying daily streak
                </span>
                <span className="flex items-center gap-1.5 font-semibold tabular-nums text-[var(--text)]">
                  <Flame
                    className="h-4 w-4 text-[var(--accent-deep)]"
                    strokeWidth={1.75}
                  />
                  {dailyStreak.current} {dailyStreak.current === 1 ? 'day' : 'days'}
                </span>
              </div>
            </Card>

            {/* Checklist Column */}
            <div className="flex flex-col gap-5">
              {habits.filter((h) => h.status !== 'deleted' && h.status !== 'archived')
                .length === 0 ? (
                <EmptyState
                  title="Begin your practice"
                  description="Add one small daily or weekly habit. Becoming measures who you are becoming—one honest day at a time."
                  actionLabel="Create your first habit"
                  onAction={onOpenCreateHabit}
                />
              ) : todoItems.length === 0 && doneItems.length === 0 ? (
                <EmptyState
                  title="Nothing scheduled today"
                  description="A quiet day is still a day. Unscheduled and paused habits never count against your score."
                  actionLabel="Add a habit"
                  onAction={onOpenCreateHabit}
                />
              ) : (
                <>
                  {/* To do section */}
                  <section aria-label="To do today" className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
                        To do{' '}
                        <span className="ml-1 text-[14px] font-normal tabular-nums text-[var(--text-muted)]">
                          ({todoItems.length})
                        </span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => setGroupByCategory((v) => !v)}
                        aria-pressed={groupByCategory}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {groupByCategory ? 'Flat list' : 'By category'}
                      </button>
                    </div>

                    {todoItems.length === 0 ? (
                      <div className="rounded-[14px] border border-[var(--border)] bg-[var(--card)] px-4 py-5 text-center text-[14px] text-[var(--text-muted)]">
                        All scheduled habits for today are checked off.
                      </div>
                    ) : groupByCategory ? (
                      renderCategoryGroupedTodo()
                    ) : (
                      <AnimatedList
                        items={todoItems}
                        frame={false}
                        theme={isDark ? 'dark' : 'light'}
                        accentColor="var(--accent)"
                        showGradients={false}
                        selectOnHover={!isTouch}
                        enableArrowNavigation={true}
                        animateOnce={true}
                        gap={8}
                        width="100%"
                        maxHeight="none"
                        className="becoming-habit-list w-full"
                        onItemSelect={(item) => onOpenHabitDetail(item.habit)}
                        renderItem={(item) => renderHabitRow(item)}
                      />
                    )}
                  </section>

                  {/* Done section */}
                  {doneItems.length > 0 && (
                    <section aria-label="Completed today" className="flex flex-col gap-2.5">
                      <h2 className="font-display text-[15px] font-semibold text-[var(--text-muted)]">
                        Done ({doneItems.length})
                      </h2>
                      <AnimatedList
                        items={doneItems}
                        frame={false}
                        theme={isDark ? 'dark' : 'light'}
                        accentColor="var(--accent)"
                        showGradients={false}
                        selectOnHover={false}
                        enableArrowNavigation={true}
                        animateOnce={true}
                        gap={8}
                        width="100%"
                        maxHeight="none"
                        className="becoming-habit-list w-full"
                        onItemSelect={(item) => onOpenHabitDetail(item.habit)}
                        renderItem={(item) => renderHabitRow(item)}
                      />
                    </section>
                  )}

                  {/* Collapsed Skipped / Not today */}
                  {skippedItems.length > 0 && (
                    <section aria-label="Skipped or not scheduled today">
                      <button
                        type="button"
                        onClick={() => setShowSkippedGroup((v) => !v)}
                        aria-expanded={showSkippedGroup}
                        className="flex min-h-[44px] w-full items-center justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)]/60 px-4 py-2 text-[14px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <span>
                          Skipped / Not today ({skippedItems.length})
                        </span>
                        {showSkippedGroup ? (
                          <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                        ) : (
                          <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                        )}
                      </button>

                      {showSkippedGroup && (
                        <div className="mt-2.5 flex flex-col gap-2">
                          {skippedItems.map((it) => (
                            <React.Fragment key={it.habit.id}>
                              {renderHabitRow(it)}
                            </React.Fragment>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}
            </div>
          </AppAnimatedContent>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteCandidate)}
        onClose={() => setDeleteCandidate(null)}
        onConfirm={async () => {
          if (deleteCandidate) {
            await deleteHabit(deleteCandidate.id, 'keep-history');
          }
        }}
        title={`Remove "${deleteCandidate?.name ?? ''}"?`}
        description="This removes the habit from Today and future schedules while preserving all past completions and history snapshots."
        confirmLabel="Remove habit"
        destructive={true}
      />
    </div>
  );
}
