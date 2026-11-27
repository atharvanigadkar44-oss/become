import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { HabitSchedule, ThemeMode } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import {
  isNotificationsSupported,
  requestNotificationPermission,
} from '../../lib/notifications';
import {
  AppMagnet,
  AppRotatingText,
  AppSilkBackdrop,
  AppSplitText,
} from '../../components/motion';
import { Button, Input, Segmented } from '../../components/ui';

interface StarterHabitOption {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  schedule: HabitSchedule;
  targetPerDay: number;
}

const STARTER_HABITS: StarterHabitOption[] = [
  {
    id: 's1',
    name: 'Morning Hydration',
    description: 'Start the day with a full glass of water.',
    categoryId: 'cat-health',
    schedule: { type: 'daily' },
    targetPerDay: 1,
  },
  {
    id: 's2',
    name: '20-Minute Quiet Reading',
    description: 'Read without phone notifications.',
    categoryId: 'cat-education',
    schedule: { type: 'daily' },
    targetPerDay: 1,
  },
  {
    id: 's3',
    name: 'Strength & Mobility',
    description: 'Three focused movement sessions each week.',
    categoryId: 'cat-fitness',
    schedule: { type: 'weekdays', weekdays: [1, 3, 5] },
    targetPerDay: 1,
  },
  {
    id: 's4',
    name: '10-Minute Stillness',
    description: 'Quiet breathwork or reflection.',
    categoryId: 'cat-mindfulness',
    schedule: { type: 'daily' },
    targetPerDay: 1,
  },
  {
    id: 's5',
    name: 'Deep Work Block',
    description: 'Uninterrupted focus on what matters most.',
    categoryId: 'cat-productivity',
    schedule: { type: 'times_per_week', timesPerWeek: 4 },
    targetPerDay: 1,
  },
];

export function OnboardingScreen({
  resolvedTheme,
}: {
  resolvedTheme: 'light' | 'dark';
}) {
  const settings = useAppStore((s) => s.settings);
  const todayKey = useAppStore((s) => s.todayKey);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const createHabit = useAppStore((s) => s.createHabit);

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [name, setName] = useState(settings.name);
  const [selectedStarters, setSelectedStarters] = useState<string[]>([
    's1',
    's2',
  ]);
  const [wantReminders, setWantReminders] = useState(false);
  const [saving, setSaving] = useState(false);

  const isDark = resolvedTheme === 'dark';

  const toggleStarter = (id: string) => {
    setSelectedStarters((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const finishOnboarding = async (skipAll = false) => {
    setSaving(true);
    try {
      if (!skipAll) {
        for (const id of selectedStarters) {
          const item = STARTER_HABITS.find((s) => s.id === id);
          if (!item) continue;
          await createHabit({
            name: item.name,
            description: item.description,
            categoryId: item.categoryId,
            schedule: item.schedule,
            targetPerDay: item.targetPerDay,
            startDate: todayKey,
            reminder: {
              enabled: wantReminders,
              time: '09:00',
              days: [0, 1, 2, 3, 4, 5, 6],
            },
          });
        }
      }
      await updateSettings({
        name: name.trim(),
        onboardingDone: true,
        notificationsEnabled: wantReminders,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReminderOptIn = async () => {
    if (!wantReminders && isNotificationsSupported()) {
      const perm = await requestNotificationPermission();
      setWantReminders(perm === 'granted');
    } else {
      setWantReminders(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center px-4 py-10">
      <AppSilkBackdrop isDark={isDark} />

      <div className="relative z-10 w-full max-w-lg rounded-[20px] border border-[var(--border)] bg-[var(--card)]/95 p-6 shadow-xl sm:p-8">
        {/* Progress Dots & Skip */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2" aria-label="Onboarding progress">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  idx === step
                    ? 'w-6 bg-[var(--accent-deep)]'
                    : 'w-2 bg-[var(--border)]'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => void finishOnboarding(true)}
            className="min-h-[36px] px-2 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            Skip setup
          </button>
        </div>

        {step === 0 && (
          <div className="flex flex-col gap-6">
            <div>
              <AppSplitText
                text="Becoming"
                tag="h1"
                effect="blur"
                className="font-display text-[34px] font-bold tracking-tight text-[var(--text)] sm:text-[42px]"
              />
              <p className="mt-2 text-[16px] leading-relaxed text-[var(--text-muted)]">
                Don&apos;t just track what you do. Measure who you&apos;re
                becoming.
              </p>
              <div className="mt-3 flex min-h-[1.75rem] items-center text-[15px] font-medium text-[var(--accent-deep)]">
                <AppRotatingText
                  texts={[
                    'Build Discipline',
                    'Stay Consistent',
                    'Keep Growing',
                    'Measure Progress',
                  ]}
                />
              </div>
            </div>

            <Input
              label="What should we call you? (optional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your first name"
            />

            <AppMagnet className="w-full">
              <Button
                size="lg"
                className="w-full"
                onClick={() => setStep(1)}
              >
                Continue
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </AppMagnet>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="font-display text-[24px] font-semibold text-[var(--text)]">
                Choose a gentle starting rhythm
              </h1>
              <p className="mt-1 text-[14px] text-[var(--text-muted)]">
                Select any starter habits below, or leave empty to craft your
                own later.
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              {STARTER_HABITS.map((item) => {
                const selected = selectedStarters.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleStarter(item.id)}
                    aria-pressed={selected}
                    className={`flex min-h-[52px] items-center justify-between gap-3 rounded-[12px] border px-4 py-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent-deep)] bg-[var(--bg-soft)]'
                        : 'border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-soft)]/50'
                    }`}
                  >
                    <div>
                      <p className="text-[15px] font-medium text-[var(--text)]">
                        {item.name}
                      </p>
                      <p className="text-[12px] text-[var(--text-muted)]">
                        {item.description}
                      </p>
                    </div>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border ${
                        selected
                          ? 'border-[var(--accent-deep)] bg-[var(--accent-deep)] text-white dark:text-[#111713]'
                          : 'border-[var(--border)]'
                      }`}
                    >
                      {selected && <Check className="h-4 w-4" strokeWidth={2} />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button variant="secondary" onClick={() => setStep(0)}>
                Back
              </Button>
              <Button size="lg" className="flex-1" onClick={() => setStep(2)}>
                Continue
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-6">
            <div>
              <h1 className="font-display text-[24px] font-semibold text-[var(--text)]">
                Set your workspace tone
              </h1>
              <p className="mt-1 text-[14px] text-[var(--text-muted)]">
                Everything stays private on your device. You can change any of
                these in Settings anytime.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-[var(--text)]">
                Appearance
              </span>
              <Segmented<ThemeMode>
                ariaLabel="Choose theme"
                value={settings.theme}
                onChange={(val) => void updateSettings({ theme: val })}
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                  { value: 'system', label: 'System' },
                ]}
              />
            </div>

            {isNotificationsSupported() && (
              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-4">
                <div>
                  <p className="text-[14px] font-medium text-[var(--text)]">
                    Gentle reminders
                  </p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Optional notifications while app is open
                  </p>
                </div>
                <Button
                  variant={wantReminders ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => void handleReminderOptIn()}
                >
                  {wantReminders ? 'Enabled' : 'Turn on'}
                </Button>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button variant="secondary" onClick={() => setStep(1)}>
                Back
              </Button>
              <AppMagnet className="flex-1">
                <Button
                  size="lg"
                  className="w-full"
                  disabled={saving}
                  onClick={() => void finishOnboarding(false)}
                >
                  {saving ? 'Preparing...' : 'Enter Becoming'}
                </Button>
              </AppMagnet>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
