import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Compass,
  Sparkles,
} from 'lucide-react';
import type { InsightReport } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import {
  computeStatisticalInsights,
  generatePeriodReport,
} from '../../lib/insights';
import { formatShortDate } from '../../lib/dates';
import {
  AppBlurText,
  AppFadeContent,
  AppStarBorder,
  PixelTransitionRaw,
  useAppMotion,
} from '../../components/motion';
import {
  Button,
  Card,
  EmptyState,
  Segmented,
  Skeleton,
} from '../../components/ui';

export function CoachScreen({
  resolvedTheme,
  onOpenSettings,
}: {
  resolvedTheme: 'light' | 'dark';
  onOpenSettings: () => void;
}) {
  const habits = useAppStore((s) => s.habits);
  const habitVersions = useAppStore((s) => s.habitVersions);
  const pauseIntervals = useAppStore((s) => s.pauseIntervals);
  const dayRecords = useAppStore((s) => s.dayRecords);
  const settings = useAppStore((s) => s.settings);
  const todayKey = useAppStore((s) => s.todayKey);
  const insightReports = useAppStore((s) => s.insightReports);
  const saveInsightReport = useAppStore((s) => s.saveInsightReport);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const isDark = resolvedTheme === 'dark';
  const { level } = useAppMotion();

  const [reportPeriod, setReportPeriod] = useState<'weekly' | 'monthly'>(
    'weekly'
  );
  const [reportUnwrapped, setReportUnwrapped] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const { insights, aggregated } = useMemo(
    () =>
      computeStatisticalInsights(
        todayKey,
        habits,
        habitVersions,
        pauseIntervals,
        dayRecords,
        settings
      ),
    [habits, habitVersions, pauseIntervals, dayRecords, settings, todayKey]
  );

  const freshReport = useMemo(
    () =>
      generatePeriodReport(
        reportPeriod,
        todayKey,
        habits,
        habitVersions,
        pauseIntervals,
        dayRecords,
        settings
      ),
    [
      reportPeriod,
      todayKey,
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      settings,
    ]
  );

  const cachedReport = useMemo(
    () => insightReports.find((r) => r.periodKey === freshReport.periodKey),
    [insightReports, freshReport.periodKey]
  );

  const activeReport: InsightReport = cachedReport ?? freshReport;

  const handleUnwrapReport = async () => {
    setReportUnwrapped(true);
    if (!cachedReport) {
      window.setTimeout(() => {
        void saveInsightReport(freshReport);
      }, 520);
    }
  };

  const handleGenerateAiNarrative = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: aggregated }),
      });
      const data = (await res.json()) as {
        narrative?: string;
        generatedAt?: string;
        error?: string;
      };
      if (!res.ok || !data.narrative) {
        setAiError(
          data.error ||
            'AI coaching service could not generate a reflection right now.'
        );
        return;
      }
      await saveInsightReport({
        ...activeReport,
        aiNarrative: data.narrative,
        aiGeneratedAt: data.generatedAt ?? new Date().toISOString(),
      });
    } catch {
      setAiError(
        'Unable to reach the coaching service (check your connection). Statistical insights remain fully available below.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const pastReports = useMemo(
    () =>
      [...insightReports]
        .filter((r) => r.periodKey !== activeReport.periodKey)
        .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt))
        .slice(0, 6),
    [insightReports, activeReport.periodKey]
  );

  const reportBody = (
    <div className="flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-medium text-[var(--text-muted)]">
            {activeReport.periodLabel}
          </p>
          <h2 className="font-display text-[19px] font-semibold text-[var(--text)]">
            Period Consistency Review
          </h2>
        </div>
        {activeReport.score !== null && (
          <span className="font-display text-[26px] font-bold tabular-nums text-[var(--accent-deep)]">
            {activeReport.score}%
          </span>
        )}
      </div>

      <p className="text-[14px] leading-relaxed text-[var(--text)]">
        {activeReport.summary}
      </p>

      {activeReport.wins.length > 0 && (
        <div>
          <h3 className="text-[12px] font-semibold tracking-[0.02em] text-[var(--accent-deep)]">
            Wins
          </h3>
          <ul className="mt-1.5 flex flex-col gap-1 text-[14px] text-[var(--text)]">
            {activeReport.wins.map((w, i) => (
              <li key={i}>· {w}</li>
            ))}
          </ul>
        </div>
      )}

      {activeReport.risks.length > 0 && (
        <div>
          <h3 className="text-[12px] font-semibold tracking-[0.02em] text-[var(--warning)]">
            Watchpoints
          </h3>
          <ul className="mt-1.5 flex flex-col gap-1 text-[14px] text-[var(--text)]">
            {activeReport.risks.map((r, i) => (
              <li key={i}>· {r}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="text-[12px] font-semibold tracking-[0.02em] text-[var(--text-muted)]">
          Three concrete adjustments
        </h3>
        <ul className="mt-1.5 flex flex-col gap-1.5 text-[14px] text-[var(--text)]">
          {activeReport.suggestions.map((s, i) => (
            <li key={i}>
              {i + 1}. {s}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-3.5">
        <p className="text-[12px] font-medium text-[var(--text-muted)]">
          Suggested focus for next period
        </p>
        <p className="mt-0.5 text-[14px] font-semibold text-[var(--text)]">
          {activeReport.focus}
        </p>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[var(--text-muted)]">
            Grounded observations from your logs
          </p>
          <AppBlurText
            text="Coach & Insights"
            as="h1"
            className="font-display text-[26px] font-semibold leading-[1.15] text-[var(--text)] sm:text-[32px]"
          />
        </div>

        <Segmented
          ariaLabel="Report period"
          value={reportPeriod}
          onChange={(val) => {
            setReportPeriod(val);
            setReportUnwrapped(false);
          }}
          options={[
            { value: 'weekly', label: 'Weekly review' },
            { value: 'monthly', label: 'Monthly review' },
          ]}
        />
      </header>

      <AppFadeContent effect="fade" duration={0.45} className="flex flex-col gap-6">
        {/* Featured Coach Card with StarBorder */}
        <AppStarBorder isDark={isDark}>
          {level === 'full' && !cachedReport ? (
            <PixelTransitionRaw
              firstContent={
                <div className="flex h-full min-h-[236px] w-full flex-col items-center justify-center p-6 text-center">
                  <Compass
                    className="h-7 w-7 text-[var(--accent-deep)]"
                    strokeWidth={1.75}
                  />
                  <h2 className="mt-3 font-display text-[19px] font-semibold text-[var(--text)]">
                    {activeReport.periodLabel}
                  </h2>
                  <p className="mt-1 max-w-md text-[14px] text-[var(--text-muted)]">
                    Your {reportPeriod} statistical review is ready based on{' '}
                    {activeReport.eligibleSlots} scheduled habit slots.
                  </p>
                  <Button onClick={() => void handleUnwrapReport()} className="mt-4">
                    <BookOpenCheck className="h-4 w-4" strokeWidth={1.75} />
                    Open {reportPeriod} review
                  </Button>
                </div>
              }
              secondContent={reportBody}
              gridSize={12}
              pixelColor={isDark ? '#3B4C3F' : '#B3C1AF'}
              animationStepDuration={0.32}
              trigger="manual"
              active={reportUnwrapped}
              once={true}
              aspectRatio="auto"
              className="w-full"
            />
          ) : (
            reportBody
          )}
        </AppStarBorder>

        {/* Section 1: Automatic Statistical Insights */}
        <section aria-label="Statistical insights">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-[18px] font-semibold text-[var(--text)]">
              Statistical patterns
            </h2>
            <span className="text-[12px] text-[var(--text-muted)]">
              Computed locally · hidden until enough data exists
            </span>
          </div>

          {insights.length === 0 ? (
            <EmptyState
              title="Gathering baseline data"
              description="Keep logging your habits over at least a week. Patterns only appear once there are enough completed and scheduled occurrences to support them."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {insights.map((ins) => (
                <Card key={ins.id} padding="p-5">
                  <p className="text-[12px] font-semibold tracking-[0.02em] text-[var(--accent-deep)]">
                    {ins.title}
                  </p>
                  <p className="mt-1.5 text-[15px] leading-snug text-[var(--text)]">
                    {ins.summary}
                  </p>
                  <p className="mt-2.5 text-[12px] tabular-nums text-[var(--text-muted)]">
                    Evidence: {ins.evidence}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Optional Written AI Narrative */}
        <section aria-label="Written AI coaching">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-xl">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="h-4 w-4 text-[var(--accent-deep)]"
                    strokeWidth={1.75}
                  />
                  <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
                    Written coaching reflection
                  </h2>
                </div>
                <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                  {settings.aiCoachingEnabled
                    ? 'Sends only your aggregated numerical summary (never personal notes) to generate a concise written reflection.'
                    : 'Optional: enable the connected coaching service to generate a written reflection from your aggregated statistics.'}
                </p>
              </div>

              {settings.aiCoachingEnabled ? (
                <Button
                  size="sm"
                  onClick={() => void handleGenerateAiNarrative()}
                  disabled={aiLoading || aggregated.totalScheduled === 0}
                >
                  {aiLoading
                    ? 'Reflecting...'
                    : activeReport.aiNarrative
                      ? 'Refresh reflection'
                      : 'Generate reflection'}
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      void updateSettings({ aiCoachingEnabled: true })
                    }
                  >
                    Connect AI coaching
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onOpenSettings}
                  >
                    Settings
                  </Button>
                </div>
              )}
            </div>

            {aiLoading && (
              <div className="mt-4 flex flex-col gap-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            )}

            {aiError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger)]/5 p-3.5 text-[13px] text-[var(--text)]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]"
                  strokeWidth={1.75}
                />
                <span>{aiError}</span>
              </div>
            )}

            {activeReport.aiNarrative && !aiLoading && (
              <div className="mt-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-4">
                <p className="mb-2 text-[11px] font-semibold tracking-[0.02em] text-[var(--accent-deep)]">
                  AI-written, based on your statistics
                </p>
                <div className="whitespace-pre-line text-[14px] leading-relaxed text-[var(--text)]">
                  {activeReport.aiNarrative}
                </div>
              </div>
            )}
          </Card>
        </section>

        {/* Cached Past Reports */}
        {pastReports.length > 0 && (
          <section aria-label="Previous cached reviews">
            <h2 className="mb-3 font-display text-[16px] font-semibold text-[var(--text)]">
              Saved reviews
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pastReports.map((rep) => (
                <Card key={rep.periodKey} padding="p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[14px] font-semibold text-[var(--text)]">
                      {rep.periodLabel}
                    </p>
                    <span className="font-display text-[15px] font-bold tabular-nums text-[var(--accent-deep)]">
                      {rep.score !== null ? `${rep.score}%` : '—'}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                    {rep.focus}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                    Generated {formatShortDate(rep.generatedAt.slice(0, 10))}
                  </p>
                </Card>
              ))}
            </div>
          </section>
        )}
      </AppFadeContent>
    </div>
  );
}
