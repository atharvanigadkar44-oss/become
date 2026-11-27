import React, { useMemo, useState } from 'react';
import { ArrowLeft, Award, Lock } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { evaluateAchievements } from '../../lib/achievements';
import { formatShortDate } from '../../lib/dates';
import {
  AppBlurText,
  AppFadeContent,
  AppParticlesBackdrop,
  AppShinyText,
  PixelTransitionRaw,
  useAppMotion,
} from '../../components/motion';
import { Button, Card } from '../../components/ui';

export function AchievementsScreen({
  resolvedTheme,
  onBack,
}: {
  resolvedTheme: 'light' | 'dark';
  onBack: () => void;
}) {
  const habits = useAppStore((s) => s.habits);
  const habitVersions = useAppStore((s) => s.habitVersions);
  const pauseIntervals = useAppStore((s) => s.pauseIntervals);
  const dayRecords = useAppStore((s) => s.dayRecords);
  const achievements = useAppStore((s) => s.achievements);
  const settings = useAppStore((s) => s.settings);
  const todayKey = useAppStore((s) => s.todayKey);

  const isDark = resolvedTheme === 'dark';
  const { level } = useAppMotion();
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  const { progressList } = useMemo(
    () =>
      evaluateAchievements(
        todayKey,
        habits,
        habitVersions,
        pauseIntervals,
        dayRecords,
        achievements,
        settings
      ),
    [
      todayKey,
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      achievements,
      settings,
    ]
  );

  const unlockedCount = progressList.filter((p) => p.unlocked !== null).length;

  return (
    <div className="relative min-h-[80dvh]">
      <AppParticlesBackdrop isDark={isDark} active={true} />

      <div className="relative z-10 mx-auto max-w-[1120px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={onBack}
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              Back
            </Button>
            <div>
              <p className="text-[13px] font-medium text-[var(--text-muted)] tabular-nums">
                {unlockedCount} of {progressList.length} milestones earned
              </p>
              <AppBlurText
                text="Milestones"
                as="h1"
                className="font-display text-[26px] font-semibold leading-[1.15] text-[var(--text)] sm:text-[32px]"
              />
            </div>
          </div>
        </header>

        <AppFadeContent effect="fade" duration={0.45}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {progressList.map(({ def, unlocked, progressValue, progressPercent }) => {
              const isUnlocked = Boolean(unlocked);
              const revealed = Boolean(revealedKeys[def.key]);

              const lockedFace = (
                <div className="flex h-full flex-col justify-between p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] text-[var(--text-muted)]">
                      {isUnlocked ? (
                        <Award
                          className="h-5 w-5 text-[var(--accent-deep)]"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <Lock className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </div>
                    <span className="text-[12px] font-medium tabular-nums text-[var(--text-muted)]">
                      {progressValue}/{def.target}
                    </span>
                  </div>

                  <div className="mt-4">
                    <h2 className="font-display text-[16px] font-semibold text-[var(--text)]">
                      {isUnlocked ? (
                        <AppShinyText text={def.title} isDark={isDark} />
                      ) : (
                        def.title
                      )}
                    </h2>
                    <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                      {def.description}
                    </p>
                  </div>

                  <div className="mt-4">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-deep)] transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                      {isUnlocked
                        ? `Unlocked ${formatShortDate(unlocked!.unlockedAt.slice(0, 10))}${
                            level === 'full' ? ' · Tap to inspect' : ''
                          }`
                        : `${progressPercent}% progress`}
                    </p>
                  </div>
                </div>
              );

              const unlockedArtFace = (
                <div className="flex h-full flex-col items-center justify-center bg-[var(--bg-soft)] p-5 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-deep)] text-white dark:text-[#111713]">
                    <Award className="h-6 w-6" strokeWidth={1.75} />
                  </div>
                  <p className="mt-3 font-display text-[16px] font-semibold text-[var(--text)]">
                    <AppShinyText text={def.title} isDark={isDark} />
                  </p>
                  <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                    Earned {unlocked ? formatShortDate(unlocked.unlockedAt.slice(0, 10)) : ''}
                  </p>
                </div>
              );

              if (isUnlocked && level === 'full') {
                return (
                  <Card key={def.key} padding="p-0 overflow-hidden">
                    <PixelTransitionRaw
                      firstContent={lockedFace}
                      secondContent={unlockedArtFace}
                      gridSize={11}
                      pixelColor={isDark ? '#3B4C3F' : '#B3C1AF'}
                      animationStepDuration={0.35}
                      trigger="click"
                      active={revealed}
                      once={false}
                      onActiveChange={(next) =>
                        setRevealedKeys((prev) => ({
                          ...prev,
                          [def.key]: next,
                        }))
                      }
                      aspectRatio="auto"
                      className="min-h-[196px] w-full cursor-pointer"
                    />
                  </Card>
                );
              }

              return (
                <Card
                  key={def.key}
                  padding="p-0 overflow-hidden"
                  className={isUnlocked ? '' : 'opacity-80'}
                >
                  <div className="min-h-[196px]">{lockedFace}</div>
                </Card>
              );
            })}
          </div>
        </AppFadeContent>
      </div>
    </div>
  );
}
