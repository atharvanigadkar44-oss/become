import type { DayKey, Habit, Settings } from '../../types';
import { getWeekdayOfKey, getZonedParts } from '../dates';

export type NotificationSupportState =
  | 'granted'
  | 'default'
  | 'denied'
  | 'unsupported';

export function isNotificationsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window
  );
}

export function getNotificationPermissionState(): NotificationSupportState {
  if (!isNotificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationSupportState> {
  if (!isNotificationsSupported()) return 'unsupported';
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return Notification.permission;
  }
}

export async function showHabitNotification(params: {
  title: string;
  body: string;
  tag: string;
  habitId?: string;
  habitName?: string;
  dateKey?: DayKey;
}): Promise<boolean> {
  if (getNotificationPermissionState() !== 'granted') return false;

  const options: NotificationOptions & {
    actions?: Array<{ action: string; title: string }>;
  } = {
    body: params.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: params.tag,
    data: {
      habitId: params.habitId,
      habitName: params.habitName,
      dateKey: params.dateKey,
      body: params.body,
      tag: params.tag,
    },
  };

  if (params.habitId) {
    options.actions = [
      { action: 'mark-done', title: 'Mark done' },
      { action: 'snooze', title: 'Snooze 15 min' },
    ];
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(params.title, options);
        return true;
      }
    }
    new Notification(params.title, options);
    return true;
  } catch {
    return false;
  }
}

export async function sendTestNotification(): Promise<{
  ok: boolean;
  message: string;
}> {
  const perm = getNotificationPermissionState();
  if (perm === 'unsupported') {
    return {
      ok: false,
      message: 'Web notifications are not supported in this browser.',
    };
  }
  if (perm === 'denied') {
    return {
      ok: false,
      message:
        'Notifications are blocked in your browser site settings. Re-enable them there to test reminders.',
    };
  }
  if (perm === 'default') {
    const requested = await requestNotificationPermission();
    if (requested !== 'granted') {
      return {
        ok: false,
        message: 'Permission was not granted.',
      };
    }
  }

  const shown = await showHabitNotification({
    title: 'Becoming — Reminder active',
    body: 'Quiet consistency starts with one intentional check-in.',
    tag: 'becoming-test-notification',
  });
  return shown
    ? { ok: true, message: 'Test notification delivered.' }
    : { ok: false, message: 'Could not display notification in this context.' };
}

// Active timer handles while app/PWA is running
let activeTimers: number[] = [];
const deliveredTagsToday = new Set<string>();

export function clearScheduledReminders(): void {
  for (const id of activeTimers) {
    window.clearTimeout(id);
  }
  activeTimers = [];
}

export function scheduleActiveReminders(params: {
  habits: Habit[];
  settings: Settings;
  todayKey: DayKey;
  completedHabitIdsToday: Set<string>;
}): void {
  clearScheduledReminders();
  if (
    typeof window === 'undefined' ||
    !params.settings.notificationsEnabled ||
    getNotificationPermissionState() !== 'granted'
  ) {
    return;
  }

  const now = new Date();
  const parts = getZonedParts(params.settings.timezone, now);
  const nowMinutes = parts.hour * 60 + parts.minute;
  const todayDow = getWeekdayOfKey(params.todayKey);

  for (const habit of params.habits) {
    if (habit.status !== 'active' || !habit.reminder.enabled) continue;
    if (params.completedHabitIdsToday.has(habit.id)) continue;
    if (
      habit.reminder.days.length > 0 &&
      !habit.reminder.days.includes(todayDow)
    ) {
      continue;
    }

    const [hh, mm] = habit.reminder.time.split(':').map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
    const targetMinutes = hh * 60 + mm;
    const deltaMinutes = targetMinutes - nowMinutes;

    const tag = `becoming-habit-${habit.id}-${params.todayKey}`;
    if (deliveredTagsToday.has(tag)) continue;

    if (deltaMinutes >= 0 && deltaMinutes <= 24 * 60) {
      const delayMs = Math.max(500, deltaMinutes * 60 * 1000 - now.getSeconds() * 1000);
      const timerId = window.setTimeout(() => {
        deliveredTagsToday.add(tag);
        void showHabitNotification({
          title: `Becoming · ${habit.name}`,
          body: habit.description || 'Scheduled for today — ready when you are.',
          tag,
          habitId: habit.id,
          habitName: habit.name,
          dateKey: params.todayKey,
        });
      }, delayMs);
      activeTimers.push(timerId);
    }
  }

  if (params.settings.dailySummaryEnabled) {
    const [sh, sm] = params.settings.dailySummaryTime.split(':').map(Number);
    if (!Number.isNaN(sh) && !Number.isNaN(sm)) {
      const targetMin = sh * 60 + sm;
      const deltaMin = targetMin - nowMinutes;
      const tag = `becoming-summary-${params.todayKey}`;
      if (!deliveredTagsToday.has(tag) && deltaMin >= 0) {
        const delayMs = Math.max(500, deltaMin * 60 * 1000);
        const timerId = window.setTimeout(() => {
          deliveredTagsToday.add(tag);
          void showHabitNotification({
            title: 'Becoming · Evening check-in',
            body: 'Review your remaining habits before today wraps up.',
            tag,
          });
        }, delayMs);
        activeTimers.push(timerId);
      }
    }
  }
}
