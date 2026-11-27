import React, { useEffect, useRef, useState } from 'react';
import { Award, Lock, X } from 'lucide-react';
import type { Achievement } from '../../types';
import { ACHIEVEMENT_DEFINITIONS } from '../../lib/achievements';
import {
  AppShinyText,
  AppStarBorder,
  ClickSparkRaw,
  PixelTransitionRaw,
  useAppMotion,
} from '../../components/motion';
import type { ClickSparkHandle } from '../../reactbits/ClickSpark/ClickSpark';
import { Button } from '../../components/ui';

export function AchievementUnlockDialog({
  achievement,
  resolvedTheme,
  onClose,
}: {
  achievement: Achievement | null;
  resolvedTheme: 'light' | 'dark';
  onClose: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const sparkRef = useRef<ClickSparkHandle | null>(null);
  const { level } = useAppMotion();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    if (!achievement) {
      setRevealed(false);
      return;
    }
    const t = window.setTimeout(() => setRevealed(true), 160);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [achievement, onClose]);

  if (!achievement) return null;

  const def = ACHIEVEMENT_DEFINITIONS.find((d) => d.key === achievement.key);
  if (!def) return null;

  const innerContent = (
    <div className="relative flex flex-col items-center p-6 text-center">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close milestone dialog"
        className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] cursor-pointer"
      >
        <X className="h-5 w-5" strokeWidth={1.75} />
      </button>

      <div className="mt-2 h-28 w-28 overflow-hidden rounded-[16px] border border-[var(--border)]">
        {level === 'full' ? (
          <PixelTransitionRaw
            firstContent={
              <div className="flex h-full w-full items-center justify-center bg-[var(--bg-soft)] text-[var(--text-muted)]">
                <Lock className="h-7 w-7" strokeWidth={1.75} />
              </div>
            }
            secondContent={
              <div className="flex h-full w-full items-center justify-center bg-[var(--accent-deep)] text-white dark:text-[#111713]">
                <Award className="h-10 w-10" strokeWidth={1.75} />
              </div>
            }
            gridSize={10}
            pixelColor={isDark ? '#3B4C3F' : '#B3C1AF'}
            animationStepDuration={0.25}
            active={revealed}
            once={true}
            aspectRatio="100%"
            className="h-full w-full"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[var(--accent-deep)] text-white dark:text-[#111713]">
            <Award className="h-10 w-10" strokeWidth={1.75} />
          </div>
        )}
      </div>

      <p className="mt-4 text-[12px] font-medium tracking-[0.02em] text-[var(--text-muted)]">
        Milestone unlocked
      </p>
      <h2 className="mt-1 font-display text-[22px] font-semibold text-[var(--text)]">
        <AppShinyText text={def.title} isDark={isDark} />
      </h2>
      <p className="mt-2 max-w-xs text-[14px] text-[var(--text-muted)]">
        {def.description}
      </p>

      <div className="mt-6">
        <ClickSparkRaw
          ref={sparkRef}
          sparkColor={['#596B54', '#879B83', '#B3C1AF']}
          sparkCount={9}
          sparkSize={10}
          duration={400}
          disabled={level !== 'full'}
        >
          <Button
            onClick={() => {
              sparkRef.current?.spark();
              window.setTimeout(onClose, level === 'full' ? 220 : 0);
            }}
          >
            Nice
          </Button>
        </ClickSparkRaw>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Milestone unlocked: ${def.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm">
        {def.major ? (
          <AppStarBorder isDark={isDark}>{innerContent}</AppStarBorder>
        ) : (
          <div className="becoming-card">{innerContent}</div>
        )}
      </div>
    </div>
  );
}
