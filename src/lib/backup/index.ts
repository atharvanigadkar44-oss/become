import type {
  BecomingBackupPayload,
  Category,
  DayRecord,
  Habit,
  HabitVersion,
  PauseInterval,
  Settings,
  Achievement,
} from '../../types';

export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupPreview {
  valid: boolean;
  error?: string;
  payload?: BecomingBackupPayload;
  habitCount: number;
  recordCount: number;
  categoryCount: number;
  achievementCount: number;
  dateRange: { from: string; to: string } | null;
}

export function serializeBackupPayload(params: {
  settings: Settings;
  categories: Category[];
  habits: Habit[];
  habitVersions: HabitVersion[];
  pauseIntervals: PauseInterval[];
  dayRecords: DayRecord[];
  achievements: Achievement[];
}): BecomingBackupPayload {
  const { id: _ignoreId, ...safeSettings } = params.settings;
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: 'Becoming',
    exportedAt: new Date().toISOString(),
    settings: safeSettings,
    categories: params.categories,
    habits: params.habits,
    habitVersions: params.habitVersions,
    pauseIntervals: params.pauseIntervals,
    dayRecords: params.dayRecords,
    achievements: params.achievements,
  };
}

export function validateAndPreviewBackup(rawJson: string): BackupPreview {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return {
        valid: false,
        error: 'Backup file must contain a JSON object.',
        habitCount: 0,
        recordCount: 0,
        categoryCount: 0,
        achievementCount: 0,
        dateRange: null,
      };
    }

    const obj = parsed as Partial<BecomingBackupPayload>;
    if (obj.app !== 'Becoming' || typeof obj.schemaVersion !== 'number') {
      return {
        valid: false,
        error: 'This file is not a recognized Becoming backup.',
        habitCount: 0,
        recordCount: 0,
        categoryCount: 0,
        achievementCount: 0,
        dateRange: null,
      };
    }

    if (
      !Array.isArray(obj.habits) ||
      !Array.isArray(obj.dayRecords) ||
      !Array.isArray(obj.categories)
    ) {
      return {
        valid: false,
        error: 'Backup is missing required habits, records, or categories arrays.',
        habitCount: 0,
        recordCount: 0,
        categoryCount: 0,
        achievementCount: 0,
        dateRange: null,
      };
    }

    for (const h of obj.habits) {
      if (!h.id || !h.name || !h.schedule || !h.startDate) {
        return {
          valid: false,
          error: 'Backup contains a malformed habit entry.',
          habitCount: 0,
          recordCount: 0,
          categoryCount: 0,
          achievementCount: 0,
          dateRange: null,
        };
      }
    }

    for (const r of obj.dayRecords) {
      if (!r.id || !r.habitId || !r.date || !r.status) {
        return {
          valid: false,
          error: 'Backup contains a malformed day record entry.',
          habitCount: 0,
          recordCount: 0,
          categoryCount: 0,
          achievementCount: 0,
          dateRange: null,
        };
      }
    }

    let minDate: string | null = null;
    let maxDate: string | null = null;
    for (const r of obj.dayRecords) {
      if (!minDate || r.date < minDate) minDate = r.date;
      if (!maxDate || r.date > maxDate) maxDate = r.date;
    }

    const payload: BecomingBackupPayload = {
      schemaVersion: obj.schemaVersion,
      app: 'Becoming',
      exportedAt: obj.exportedAt ?? new Date().toISOString(),
      settings: obj.settings as BecomingBackupPayload['settings'],
      categories: obj.categories,
      habits: obj.habits,
      habitVersions: Array.isArray(obj.habitVersions) ? obj.habitVersions : [],
      pauseIntervals: Array.isArray(obj.pauseIntervals) ? obj.pauseIntervals : [],
      dayRecords: obj.dayRecords,
      achievements: Array.isArray(obj.achievements) ? obj.achievements : [],
    };

    return {
      valid: true,
      payload,
      habitCount: payload.habits.length,
      recordCount: payload.dayRecords.length,
      categoryCount: payload.categories.length,
      achievementCount: payload.achievements.length,
      dateRange: minDate && maxDate ? { from: minDate, to: maxDate } : null,
    };
  } catch {
    return {
      valid: false,
      error: 'Could not parse JSON. Ensure the file is a valid Becoming JSON export.',
      habitCount: 0,
      recordCount: 0,
      categoryCount: 0,
      achievementCount: 0,
      dateRange: null,
    };
  }
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportDayRecordsToCsv(records: DayRecord[]): string {
  const header = [
    'date',
    'habitId',
    'habitName',
    'category',
    'status',
    'count',
    'target',
    'scheduled',
    'edited',
    'completedAt',
    'note',
  ].join(',');

  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const rows = sorted.map((r) =>
    [
      r.date,
      r.habitId,
      r.snapshot?.name ?? '',
      r.snapshot?.categoryName ?? '',
      r.status,
      r.count,
      r.snapshot?.target ?? 1,
      r.snapshot?.scheduled ?? true,
      Boolean(r.edited),
      r.completedAt ?? '',
      r.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
