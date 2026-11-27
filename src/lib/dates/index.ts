import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import { addDays, format } from 'date-fns';
import type { DayKey } from '../../types';

export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getSupportedTimezones(): string[] {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
    if (typeof intl.supportedValuesOf === 'function') {
      return intl.supportedValuesOf('timeZone');
    }
  } catch {
    // fallback below
  }
  return [
    'UTC',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'Europe/London',
    'Europe/Paris',
    'Europe/Berlin',
    'Asia/Tokyo',
    'Asia/Singapore',
    'Asia/Kolkata',
    'Australia/Sydney',
  ];
}

export function getZonedParts(timezone: string, now: Date = new Date()) {
  const safeTz = timezone || 'UTC';
  try {
    const iso = formatInTimeZone(now, safeTz, "yyyy-MM-dd'T'HH:mm:ss");
    const [datePart, timePart] = iso.split('T');
    const [hourStr, minStr] = timePart.split(':');
    return {
      dayKey: datePart,
      hour: Number(hourStr),
      minute: Number(minStr),
    };
  } catch {
    const fallback = toZonedTime(now, 'UTC');
    return {
      dayKey: format(fallback, 'yyyy-MM-dd'),
      hour: fallback.getUTCHours(),
      minute: fallback.getUTCMinutes(),
    };
  }
}

export function getTodayKey(
  timezone: string,
  rolloverHour = 0,
  now: Date = new Date()
): DayKey {
  const parts = getZonedParts(timezone, now);
  if (rolloverHour > 0 && parts.hour < rolloverHour) {
    return addDaysToKey(parts.dayKey, -1);
  }
  return parts.dayKey;
}

export function getLocalHourInTimezone(
  timezone: string,
  now: Date = new Date()
): number {
  return getZonedParts(timezone, now).hour;
}

export function msUntilNextRollover(
  timezone: string,
  rolloverHour = 0,
  now: Date = new Date()
): number {
  const parts = getZonedParts(timezone, now);
  let hoursRemaining = rolloverHour - parts.hour;
  if (hoursRemaining <= 0) {
    hoursRemaining += 24;
  }
  const minutesRemaining = hoursRemaining * 60 - parts.minute;
  const ms = Math.max(1000, minutesRemaining * 60 * 1000 - now.getSeconds() * 1000);
  return Math.min(ms, 24 * 60 * 60 * 1000);
}

export function parseDayKeyToUtcDate(dayKey: DayKey): Date {
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function formatUtcDateToKey(date: Date): DayKey {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToKey(dayKey: DayKey, delta: number): DayKey {
  const dt = parseDayKeyToUtcDate(dayKey);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatUtcDateToKey(dt);
}

export function addMonthsToKey(dayKey: DayKey, deltaMonths: number): DayKey {
  const [y, m] = dayKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1, 12, 0, 0));
  return formatUtcDateToKey(dt);
}

export function diffDaysKeys(later: DayKey, earlier: DayKey): number {
  const a = parseDayKeyToUtcDate(later).getTime();
  const b = parseDayKeyToUtcDate(earlier).getTime();
  return Math.round((a - b) / (24 * 60 * 60 * 1000));
}

export function getWeekdayOfKey(dayKey: DayKey): number {
  return parseDayKeyToUtcDate(dayKey).getUTCDay(); // 0=Sun..6=Sat
}

export function getDayOfMonth(dayKey: DayKey): number {
  return Number(dayKey.split('-')[2]);
}

export function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

export function getMonthKey(dayKey: DayKey): string {
  return dayKey.slice(0, 7); // YYYY-MM
}

export function getWeekStartKey(dayKey: DayKey, weekStart: 0 | 1): DayKey {
  const dow = getWeekdayOfKey(dayKey);
  const offset = (dow - weekStart + 7) % 7;
  return addDaysToKey(dayKey, -offset);
}

export function getWeekEndKey(dayKey: DayKey, weekStart: 0 | 1): DayKey {
  return addDaysToKey(getWeekStartKey(dayKey, weekStart), 6);
}

export function enumerateDayKeys(from: DayKey, to: DayKey): DayKey[] {
  if (from > to) return [];
  const days: DayKey[] = [];
  let cursor = from;
  while (cursor <= to) {
    days.push(cursor);
    cursor = addDaysToKey(cursor, 1);
  }
  return days;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function formatDayHeader(dayKey: DayKey): string {
  const dt = parseDayKeyToUtcDate(dayKey);
  const dow = FULL_DAYS[dt.getUTCDay()];
  const month = FULL_MONTHS[dt.getUTCMonth()];
  const day = dt.getUTCDate();
  return `${dow}, ${month} ${day}`;
}

export function formatShortDate(dayKey: DayKey): string {
  const dt = parseDayKeyToUtcDate(dayKey);
  return `${SHORT_MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

export function formatMonthYear(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${FULL_MONTHS[(m || 1) - 1]} ${y}`;
}

export function getWeekdayShortLabel(dow: number): string {
  return SHORT_DAYS[((dow % 7) + 7) % 7];
}

export function getWeekdayFullLabel(dow: number): string {
  return FULL_DAYS[((dow % 7) + 7) % 7];
}

export function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatTimeHourFromIso(iso: string, timezone: string): number {
  try {
    const h = Number(formatInTimeZone(new Date(iso), timezone || 'UTC', 'H'));
    return Number.isNaN(h) ? new Date(iso).getHours() : h;
  } catch {
    return new Date(iso).getHours();
  }
}

export function formatDayKeyWithDateFns(dayKey: DayKey, pattern: string): string {
  const dt = parseDayKeyToUtcDate(dayKey);
  const localEquiv = new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
  return format(localEquiv, pattern);
}

export function getTodayPlusDays(baseDayKey: DayKey, days: number): DayKey {
  const dt = parseDayKeyToUtcDate(baseDayKey);
  const localEquiv = new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
  return format(addDays(localEquiv, days), 'yyyy-MM-dd');
}
