import React, {
  Component,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Compass,
  Settings as SettingsIcon,
  WifiOff,
} from 'lucide-react';
import type { Habit } from '../types';
import {
  pathToRoute,
  useAppStore,
  type AppRoute,
} from '../store/useAppStore';
import { msUntilNextRollover } from '../lib/dates';
import { useThemeSync } from '../hooks/useThemeSync';
import {
  useAppMotion,
  useScrollTriggerRefresh,
} from '../components/motion';
import Dock from '../reactbits/Dock/Dock';
import type { DockItem } from '../reactbits/Dock/Dock';
import { ErrorState, Skeleton } from '../components/ui';
import { UndoToast } from '../components/ui/ModalAndSheet';
import { TodayScreen } from '../features/today/TodayScreen';
import { HabitEditorSheet } from '../features/habits/HabitEditorSheet';
import { HabitManagerSheet } from '../features/habits/HabitManagerSheet';
import { HabitDetailDialog } from '../features/habits/HabitDetailDialog';
import { AchievementUnlockDialog } from '../features/achievements/AchievementUnlockDialog';
import { OnboardingScreen } from '../features/onboarding/OnboardingScreen';

const HistoryScreen = lazy(() =>
  import('../features/history/HistoryScreen').then((m) => ({
    default: m.HistoryScreen,
  }))
);
const AnalyticsScreen = lazy(() =>
  import('../features/analytics/AnalyticsScreen').then((m) => ({
    default: m.AnalyticsScreen,
  }))
);
const CoachScreen = lazy(() =>
  import('../features/coach/CoachScreen').then((m) => ({
    default: m.CoachScreen,
  }))
);
const SettingsScreen = lazy(() =>
  import('../features/settings/SettingsScreen').then((m) => ({
    default: m.SettingsScreen,
  }))
);
const AchievementsScreen = lazy(() =>
  import('../features/achievements/AchievementsScreen').then((m) => ({
    default: m.AchievementsScreen,
  }))
);

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-[100dvh] items-center justify-center p-6">
          <div className="max-w-md w-full">
            <ErrorState
              title="Becoming encountered an unexpected error"
              message={this.state.error.message}
              onRetry={() => {
                this.setState({ error: null });
                window.location.reload();
              }}
            />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AppShell() {
  const initialized = useAppStore((s) => s.initialized);
  const loading = useAppStore((s) => s.loading);
  const error = useAppStore((s) => s.error);
  const storageWarning = useAppStore((s) => s.storageWarning);
  const route = useAppStore((s) => s.route);
  const settings = useAppStore((s) => s.settings);
  const pendingAchievement = useAppStore((s) => s.pendingAchievement);

  const init = useAppStore((s) => s.init);
  const setRoute = useAppStore((s) => s.setRoute);
  const refreshTodayKey = useAppStore((s) => s.refreshTodayKey);
  const refreshData = useAppStore((s) => s.refreshData);
  const dismissAchievementDialog = useAppStore(
    (s) => s.dismissAchievementDialog
  );

  const { level, isTouch } = useAppMotion();
  const resolvedTheme = useThemeSync(settings.theme, level !== 'full');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [managerOpen, setManagerOpen] = useState(false);
  const [detailHabit, setDetailHabit] = useState<Habit | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollPositions = useRef<Record<AppRoute, number>>({
    home: 0,
    history: 0,
    analytics: 0,
    coach: 0,
    settings: 0,
    achievements: 0,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    void init(autostart);
  }, [init]);

  // Browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRoute(pathToRoute(window.location.pathname), false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [setRoute]);

  // Automatic local midnight / rollover refresh
  useEffect(() => {
    const scheduleTimer = () => {
      const ms = msUntilNextRollover(settings.timezone, settings.rolloverHour);
      return window.setTimeout(() => {
        refreshTodayKey();
      }, ms + 250);
    };
    const id = scheduleTimer();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshTodayKey();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [settings.timezone, settings.rolloverHour, refreshTodayKey]);

  // Service worker notification action listener + online/offline
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const sw = navigator.serviceWorker;
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'HABIT_MARKED_DONE') {
        void refreshData();
      }
    };
    sw?.addEventListener?.('message', onSwMessage);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      sw?.removeEventListener?.('message', onSwMessage);
    };
  }, [refreshData]);

  useScrollTriggerRefresh([route, loading]);

  const navigateTo = (next: AppRoute) => {
    if (next === route) return;
    if (scrollContainerRef.current) {
      scrollPositions.current[route] = scrollContainerRef.current.scrollTop;
    }
    setRoute(next);
    window.requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop =
          scrollPositions.current[next] ?? 0;
      }
    });
  };

  const dockItems: DockItem[] = useMemo(
    () => [
      {
        icon: <CheckCircle2 style={{ width: '1em', height: '1em' }} strokeWidth={1.75} />,
        label: 'Home',
        active: route === 'home',
        onClick: () => navigateTo('home'),
        menu: [
          {
            label: 'Add habit',
            onClick: () => {
              setEditingHabit(null);
              setEditorOpen(true);
            },
          },
          {
            label: 'Manage habits',
            onClick: () => setManagerOpen(true),
          },
        ],
      },
      {
        icon: <CalendarDays style={{ width: '1em', height: '1em' }} strokeWidth={1.75} />,
        label: 'History',
        active: route === 'history',
        onClick: () => navigateTo('history'),
      },
      {
        icon: <BarChart3 style={{ width: '1em', height: '1em' }} strokeWidth={1.75} />,
        label: 'Analytics',
        active: route === 'analytics',
        onClick: () => navigateTo('analytics'),
      },
      {
        icon: <Compass style={{ width: '1em', height: '1em' }} strokeWidth={1.75} />,
        label: 'Coach',
        active: route === 'coach',
        onClick: () => navigateTo('coach'),
      },
      {
        icon: <SettingsIcon style={{ width: '1em', height: '1em' }} strokeWidth={1.75} />,
        label: 'Settings',
        active: route === 'settings',
        onClick: () => navigateTo('settings'),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [route]
  );

  if (!initialized && loading) {
    return (
      <div className="mx-auto max-w-[1120px] px-4 pt-10 sm:px-6">
        <Skeleton className="mb-6 h-14 w-64" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
          <Skeleton className="h-56" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-6">
        <div className="w-full max-w-md">
          <ErrorState
            title="Could not open Becoming"
            message={error}
            onRetry={() => void init()}
          />
        </div>
      </div>
    );
  }

  if (!settings.onboardingDone) {
    return (
      <AppErrorBoundary>
        <OnboardingScreen resolvedTheme={resolvedTheme} />
      </AppErrorBoundary>
    );
  }

  const routeFallback = (
    <div className="mx-auto max-w-[1120px] px-4 pt-8 sm:px-6">
      <Skeleton className="mb-6 h-12 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  );

  return (
    <AppErrorBoundary>
      <div
        className={`relative flex h-[100dvh] flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)] ${
          level !== 'full' ? 'reduced-motion' : ''
        }`}
      >
        {(storageWarning || !isOnline) && (
          <div className="z-40 flex flex-wrap items-center justify-center gap-4 border-b border-[var(--border)] bg-[var(--bg-soft)] px-4 py-2 text-[12px] text-[var(--text)]">
            {!isOnline && (
              <span className="flex items-center gap-1.5">
                <WifiOff className="h-3.5 w-3.5 text-[var(--warning)]" strokeWidth={1.75} />
                Offline mode — local IndexedDB data remains active
              </span>
            )}
            {storageWarning && (
              <span className="text-[var(--danger)]">{storageWarning}</span>
            )}
          </div>
        )}

        <main
          id="snap-main-container"
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto overflow-x-hidden pb-[calc(6.25rem+env(safe-area-inset-bottom))]"
        >
          {route === 'home' && (
            <TodayScreen
              resolvedTheme={resolvedTheme}
              onOpenCreateHabit={() => {
                setEditingHabit(null);
                setEditorOpen(true);
              }}
              onOpenEditHabit={(h) => {
                setEditingHabit(h);
                setEditorOpen(true);
              }}
              onOpenManager={() => setManagerOpen(true)}
              onOpenHabitDetail={(h) => setDetailHabit(h)}
              onOpenAchievements={() => navigateTo('achievements')}
            />
          )}

          {route === 'history' && (
            <Suspense fallback={routeFallback}>
              <HistoryScreen />
            </Suspense>
          )}

          {route === 'analytics' && (
            <Suspense fallback={routeFallback}>
              <AnalyticsScreen
                resolvedTheme={resolvedTheme}
                onOpenHabitDetail={(h) => setDetailHabit(h)}
                onOpenAchievements={() => navigateTo('achievements')}
              />
            </Suspense>
          )}

          {route === 'coach' && (
            <Suspense fallback={routeFallback}>
              <CoachScreen
                resolvedTheme={resolvedTheme}
                onOpenSettings={() => navigateTo('settings')}
              />
            </Suspense>
          )}

          {route === 'settings' && (
            <Suspense fallback={routeFallback}>
              <SettingsScreen
                onOpenHabitManager={() => setManagerOpen(true)}
                onOpenAchievements={() => navigateTo('achievements')}
              />
            </Suspense>
          )}

          {route === 'achievements' && (
            <Suspense fallback={routeFallback}>
              <AchievementsScreen
                resolvedTheme={resolvedTheme}
                onBack={() => navigateTo('home')}
              />
            </Suspense>
          )}
        </main>

        {/* Bottom Dock Navigation */}
        <nav
          aria-label="Primary navigation"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <div className="pointer-events-auto">
            <Dock
              items={dockItems}
              position="bottom"
              theme={resolvedTheme}
              baseItemSize={48}
              magnification={isTouch || level !== 'full' ? 48 : 64}
              panelHeight={64}
              gap={isTouch ? 8 : 12}
              bounce={!isTouch && level === 'full'}
              autoHide={false}
              tiles={true}
              showLabels={true}
              showIndicators={true}
              accentColor={resolvedTheme === 'dark' ? '#A9C4A9' : '#596B54'}
            />
          </div>
        </nav>

        <UndoToast />

        <HabitEditorSheet
          open={editorOpen}
          onClose={() => {
            setEditorOpen(false);
            setEditingHabit(null);
          }}
          habitToEdit={editingHabit}
        />

        <HabitManagerSheet
          open={managerOpen}
          onClose={() => setManagerOpen(false)}
          onCreateNew={() => {
            setEditingHabit(null);
            setEditorOpen(true);
          }}
          onEditHabit={(h) => {
            setEditingHabit(h);
            setEditorOpen(true);
          }}
        />

        <HabitDetailDialog
          habit={detailHabit}
          open={Boolean(detailHabit)}
          onClose={() => setDetailHabit(null)}
          onEdit={(h) => {
            setEditingHabit(h);
            setEditorOpen(true);
          }}
        />

        <AchievementUnlockDialog
          achievement={pendingAchievement}
          resolvedTheme={resolvedTheme}
          onClose={dismissAchievementDialog}
        />
      </div>
    </AppErrorBoundary>
  );
}
