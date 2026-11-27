import React, { useMemo, useState } from 'react';
import { Award, HelpCircle, TrendingDown, TrendingUp } from 'lucide-react';
import type { Habit, ScoreWindow } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { formatShortDate } from '../../lib/dates';
import {
  computeCategoryBreakdown,
  computeHabitConsistencyRankings,
  computeTimeOfDayPattern,
  computeWeekdayPerformance,
  computeWindowScore,
  RATING_TIERS,
} from '../../lib/scoring';
import { computeDailyStreak } from '../../lib/streaks';
import {
  AppBlurText,
  AppCountUp,
  AppDotGridBackdrop,
  AppFadeContent,
  AppGlareCard,
  AppGradientText,
  AppShinyText,
  useAppMotion,
} from '../../components/motion';
import MagicBento from '../../reactbits/MagicBento/MagicBento';
import type { MagicBentoItem } from '../../reactbits/MagicBento/MagicBento';
import {
  CategorySplitBars,
  ConsistencyTrendChart,
  ProgressRing,
  TimeOfDayBars,
  WeekdayBarsChart,
} from '../../components/charts';
import { Button, EmptyState, Segmented } from '../../components/ui';
import { SheetOrDialog } from '../../components/ui/ModalAndSheet';

export function AnalyticsScreen({
  resolvedTheme,
  onOpenHabitDetail,
  onOpenAchievements,
}: {
  resolvedTheme: 'light' | 'dark';
  onOpenHabitDetail: (h: Habit) => void;
  onOpenAchievements: () => void;
}) {
  const habits = useAppStore((s) => s.habits);
  const habitVersions = useAppStore((s) => s.habitVersions);
  const pauseIntervals = useAppStore((s) => s.pauseIntervals);
  const dayRecords = useAppStore((s) => s.dayRecords);
  const settings = useAppStore((s) => s.settings);
  const todayKey = useAppStore((s) => s.todayKey);

  const [windowSel, setWindowSel] = useState<ScoreWindow>(
    settings.scoreWindowDefault
  );
  const [formulaOpen, setFormulaOpen] = useState(false);

  const isDark = resolvedTheme === 'dark';
  const { isTouch, level } = useAppMotion();

  const scoreData = useMemo(
    () =>
      computeWindowScore(
        windowSel,
        todayKey,
        habits,
        habitVersions,
        pauseIntervals,
        dayRecords,
        settings
      ),
    [
      windowSel,
      todayKey,
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      settings,
    ]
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

  const weekdayPerf = useMemo(
    () => computeWeekdayPerformance(scoreData.dailySeries, settings.weekStart),
    [scoreData.dailySeries, settings.weekStart]
  );

  const rankings = useMemo(
    () =>
      computeHabitConsistencyRankings(
        scoreData.fromDate,
        scoreData.toDate,
        habits,
        habitVersions,
        pauseIntervals,
        dayRecords,
        settings.weekStart
      ),
    [
      scoreData.fromDate,
      scoreData.toDate,
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      settings.weekStart,
    ]
  );

  const categoriesSplit = useMemo(
    () =>
      computeCategoryBreakdown(
        scoreData.fromDate,
        scoreData.toDate,
        habits,
        habitVersions,
        pauseIntervals,
        dayRecords
      ),
    [
      scoreData.fromDate,
      scoreData.toDate,
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
    ]
  );

  const timePattern = useMemo(
    () =>
      computeTimeOfDayPattern(
        dayRecords,
        settings.timezone,
        scoreData.fromDate,
        scoreData.toDate
      ),
    [dayRecords, settings.timezone, scoreData.fromDate, scoreData.toDate]
  );

  const bentoItems: MagicBentoItem[] = useMemo(() => {
    const scorePct = scoreData.score ?? 0;

    return [
      {
        id: 'hero-score',
        colSpan: 2,
        rowSpan: 2,
        content: (
          <AppGlareCard isDark={isDark} borderless={true} className="h-full p-5 sm:p-6">
            <div className="flex h-full flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-medium tracking-[0.02em] text-[var(--text-muted)]">
                    Consistency score
                  </p>
                  {scoreData.rating && (
                    <div className="mt-1">
                      <AppShinyText
                        text={scoreData.rating}
                        isDark={isDark}
                        className="text-[15px] font-semibold"
                      />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setFormulaOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg-soft)] px-2.5 text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                  How calculated
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <ProgressRing percentage={scorePct} size={116} strokeWidth={10}>
                  <span className="font-display text-[28px] font-bold tabular-nums">
                    {scoreData.score !== null ? (
                      <AppGradientText isDark={isDark}>
                        <AppCountUp value={scoreData.score} suffix="%" />
                      </AppGradientText>
                    ) : (
                      '—'
                    )}
                  </span>
                </ProgressRing>

                <div className="flex flex-col gap-1.5">
                  <p className="text-[14px] font-medium tabular-nums text-[var(--text)]">
                    {scoreData.completedSlots} of {scoreData.eligibleSlots}{' '}
                    scheduled completed
                  </p>
                  {scoreData.recencyWeightedScore !== null && (
                    <p className="text-[13px] tabular-nums text-[var(--text-muted)]">
                      Recency-weighted: {scoreData.recencyWeightedScore}%
                    </p>
                  )}
                  {scoreData.deltaVsPrevious !== null && (
                    <p className="flex items-center gap-1 text-[13px] font-medium tabular-nums text-[var(--accent-deep)]">
                      {scoreData.deltaVsPrevious >= 0 ? (
                        <TrendingUp className="h-4 w-4" strokeWidth={1.75} />
                      ) : (
                        <TrendingDown className="h-4 w-4" strokeWidth={1.75} />
                      )}
                      {scoreData.deltaVsPrevious > 0 ? '+' : ''}
                      {scoreData.deltaVsPrevious} pts vs prior period
                    </p>
                  )}
                </div>
              </div>
            </div>
          </AppGlareCard>
        ),
      },
      {
        id: 'streaks',
        colSpan: 2,
        rowSpan: 1,
        content: (
          <AppGlareCard isDark={isDark} borderless={true} className="h-full p-5">
            <div className="grid h-full grid-cols-2 items-center gap-4">
              <div>
                <p className="text-[12px] font-medium text-[var(--text-muted)]">
                  Current daily streak
                </p>
                <p className="mt-1 font-display text-[30px] font-bold tabular-nums text-[var(--text)]">
                  <AppCountUp value={dailyStreak.current} suffix="d" />
                </p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Threshold: {settings.streakThreshold}%
                </p>
              </div>
              <div>
                <p className="text-[12px] font-medium text-[var(--text-muted)]">
                  Longest streak
                </p>
                <p className="mt-1 font-display text-[30px] font-bold tabular-nums text-[var(--accent-deep)]">
                  <AppCountUp value={dailyStreak.longest} suffix="d" />
                </p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  {dailyStreak.longestRange
                    ? `${formatShortDate(dailyStreak.longestRange.from)} – ${formatShortDate(
                        dailyStreak.longestRange.to
                      )}`
                    : 'Not established yet'}
                </p>
              </div>
            </div>
          </AppGlareCard>
        ),
      },
      {
        id: 'weekday-pattern',
        colSpan: 2,
        rowSpan: 1,
        content: (
          <div className="flex h-full flex-col justify-between p-5">
            <p className="text-[13px] font-semibold text-[var(--text)]">
              Weekday performance
            </p>
            <WeekdayBarsChart data={weekdayPerf} />
          </div>
        ),
      },
      {
        id: 'trend-line',
        colSpan: 2,
        rowSpan: 2,
        content: (
          <div className="flex h-full flex-col justify-between p-5">
            <p className="mb-2 text-[13px] font-semibold text-[var(--text)]">
              Consistency trend
            </p>
            <ConsistencyTrendChart series={scoreData.dailySeries} />
          </div>
        ),
      },
      {
        id: 'category-split',
        colSpan: 2,
        rowSpan: 1,
        content: (
          <div className="flex h-full flex-col justify-between p-5">
            <p className="mb-3 text-[13px] font-semibold text-[var(--text)]">
              Category breakdown
            </p>
            <CategorySplitBars items={categoriesSplit} />
          </div>
        ),
      },
      {
        id: 'time-of-day',
        colSpan: 2,
        rowSpan: 1,
        content: (
          <div className="flex h-full flex-col justify-between p-5">
            <p className="mb-3 text-[13px] font-semibold text-[var(--text)]">
              Time-of-day rhythm
            </p>
            <TimeOfDayBars buckets={timePattern} />
          </div>
        ),
      },
    ];
  }, [
    scoreData,
    isDark,
    dailyStreak,
    settings.streakThreshold,
    weekdayPerf,
    categoriesSplit,
    timePattern,
  ]);

  return (
    <div className="relative min-h-[75dvh]">
      <AppDotGridBackdrop isDark={isDark} />

      <div className="relative z-10 mx-auto max-w-[1120px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium text-[var(--text-muted)]">
              Honest measurements from your stored logs
            </p>
            <AppBlurText
              text="Analytics"
              as="h1"
              className="font-display text-[26px] font-semibold leading-[1.15] text-[var(--text)] sm:text-[32px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={onOpenAchievements}
            >
              <Award className="h-4 w-4" strokeWidth={1.75} />
              Milestones
            </Button>
            <Segmented
              ariaLabel="Consistency window"
              value={windowSel}
              onChange={setWindowSel}
              options={[
                { value: 7, label: '7d' },
                { value: 30, label: '30d' },
                { value: 90, label: '90d' },
                { value: 'all', label: 'All' },
              ]}
            />
          </div>
        </header>

        {habits.filter((h) => h.status !== 'deleted').length === 0 ? (
          <EmptyState
            title="Nothing to analyze yet"
            description="Create and track habits for a few days to unlock your consistency score, weekday rhythm, and trend charts."
          />
        ) : (
          <AppFadeContent effect="focus" duration={0.55} className="flex flex-col gap-6">
            <MagicBento
              items={bentoItems}
              columns={4}
              rowHeight={192}
              gap={16}
              radius={16}
              theme={isDark ? 'dark' : 'light'}
              glowColor={isDark ? '145, 173, 145' : '89, 107, 84'}
              textAutoHide={false}
              enableBorderGlow={level === 'full'}
              enableSpotlight={level === 'full' && !isTouch}
              enableStars={false}
              enableTilt={false}
              enableMagnetism={false}
              clickEffect={level === 'full'}
              intro={level === 'full'}
              disableAnimations={level !== 'full'}
              className="becoming-bento"
            />

            {/* Habit Rankings */}
            <section aria-label="Habit consistency rankings" className="becoming-card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-[18px] font-semibold text-[var(--text)]">
                  Habit consistency rankings
                </h2>
                <span className="text-[12px] text-[var(--text-muted)]">
                  Tap any habit for its heatmap & streaks
                </span>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {rankings.map((item) => {
                  const habitObj = habits.find((h) => h.id === item.habitId);
                  return (
                    <button
                      key={item.habitId}
                      type="button"
                      onClick={() => habitObj && onOpenHabitDetail(habitObj)}
                      className="flex min-h-[56px] w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--bg-soft)]/50 px-2 rounded-[10px] cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium text-[var(--text)]">
                          {item.name}
                        </p>
                        <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                          {item.categoryName} · {item.completedDays}/{item.eligibleDays}{' '}
                          scheduled
                          {!item.hasEnoughData && ' · Not enough data yet (< 7 days)'}
                        </p>
                      </div>
                      <span className="shrink-0 font-display text-[18px] font-semibold tabular-nums text-[var(--accent-deep)]">
                        {item.rate !== null ? `${item.rate}%` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </AppFadeContent>
        )}
      </div>

      {/* How this is calculated sheet */}
      <SheetOrDialog
        open={formulaOpen}
        onClose={() => setFormulaOpen(false)}
        title="How consistency is calculated"
        maxWidth="max-w-lg"
        footer={
          <div className="flex justify-end">
            <Button onClick={() => setFormulaOpen(false)}>Got it</Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-4">
            <p className="text-[12px] font-medium text-[var(--text-muted)]">
              Your real numbers for this window
            </p>
            <p className="mt-1 font-display text-[17px] font-semibold tabular-nums text-[var(--text)]">
              {scoreData.formulaText}
            </p>
          </div>

          <div className="flex flex-col gap-2 text-[14px] leading-relaxed text-[var(--text-muted)]">
            <p>
              <strong className="text-[var(--text)]">Fair denominator:</strong>{' '}
              Unscheduled days, paused intervals, dates before a habit&apos;s start
              date, and explicitly skipped days are excluded. Zero-eligible days
              never count as 0%.
            </p>
            <p>
              <strong className="text-[var(--text)]">Flexible weekly habits:</strong>{' '}
              N-times-per-week habits contribute up to N eligible slots per week
              and are capped at 100%.
            </p>
            <p>
              <strong className="text-[var(--text)]">Recency-weighted score:</strong>{' '}
              An optional secondary metric giving recent days higher weight via
              exponential decay. It never replaces your plain percentage.
            </p>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-semibold text-[var(--text)]">
              Rating thresholds
            </p>
            <div className="divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)]">
              {RATING_TIERS.map((tier) => (
                <div
                  key={tier.label}
                  className="flex items-center justify-between px-3.5 py-2 text-[13px]"
                >
                  <span className="font-medium text-[var(--text)]">
                    {tier.label}
                  </span>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {tier.min}% – {tier.max}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SheetOrDialog>
    </div>
  );
}
