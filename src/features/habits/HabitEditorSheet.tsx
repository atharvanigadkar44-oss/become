import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Plus } from 'lucide-react';
import type { Habit, HabitSchedule } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { getWeekdayShortLabel } from '../../lib/dates';
import { formatScheduleSummary } from '../../lib/schedule';
import { Button, Input, Select, TextArea } from '../../components/ui';
import { SheetOrDialog } from '../../components/ui/ModalAndSheet';

export function HabitEditorSheet({
  open,
  onClose,
  habitToEdit,
}: {
  open: boolean;
  onClose: () => void;
  habitToEdit?: Habit | null;
}) {
  const habits = useAppStore((s) => s.habits);
  const categories = useAppStore((s) => s.categories);
  const todayKey = useAppStore((s) => s.todayKey);
  const weekStart = useAppStore((s) => s.settings.weekStart);
  const createHabit = useAppStore((s) => s.createHabit);
  const updateHabit = useAppStore((s) => s.updateHabit);
  const createCategory = useAppStore((s) => s.createCategory);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [scheduleType, setScheduleType] =
    useState<HabitSchedule['type']>('daily');
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [timesPerWeek, setTimesPerWeek] = useState(3);
  const [intervalDays, setIntervalDays] = useState(2);
  const [monthDaysText, setMonthDaysText] = useState('1, 15');
  const [targetPerDay, setTargetPerDay] = useState(1);
  const [startDate, setStartDate] = useState(todayKey);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('08:30');

  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAddingCategory(false);
    setNewCategoryName('');

    if (habitToEdit) {
      setName(habitToEdit.name);
      setDescription(habitToEdit.description);
      setCategoryId(habitToEdit.categoryId);
      setScheduleType(habitToEdit.schedule.type);
      if (habitToEdit.schedule.type === 'weekdays') {
        setWeekdays(habitToEdit.schedule.weekdays);
      } else if (habitToEdit.schedule.type === 'times_per_week') {
        setTimesPerWeek(habitToEdit.schedule.timesPerWeek);
      } else if (habitToEdit.schedule.type === 'every_n_days') {
        setIntervalDays(habitToEdit.schedule.intervalDays);
      } else if (habitToEdit.schedule.type === 'monthly_dates') {
        setMonthDaysText(habitToEdit.schedule.monthDays.join(', '));
      }
      setTargetPerDay(habitToEdit.targetPerDay);
      setStartDate(habitToEdit.startDate);
      setReminderEnabled(habitToEdit.reminder.enabled);
      setReminderTime(habitToEdit.reminder.time);
    } else {
      setName('');
      setDescription('');
      setCategoryId(categories[0]?.id ?? '');
      setScheduleType('daily');
      setWeekdays([1, 3, 5]);
      setTimesPerWeek(3);
      setIntervalDays(2);
      setMonthDaysText('1, 15');
      setTargetPerDay(1);
      setStartDate(todayKey);
      setReminderEnabled(false);
      setReminderTime('08:30');
    }
  }, [open, habitToEdit, categories, todayKey]);

  const parsedMonthDays = useMemo(() => {
    return [
      ...new Set(
        monthDaysText
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 31)
      ),
    ].sort((a, b) => a - b);
  }, [monthDaysText]);

  const builtSchedule: HabitSchedule = useMemo(() => {
    switch (scheduleType) {
      case 'daily':
        return { type: 'daily' };
      case 'weekdays':
        return { type: 'weekdays', weekdays };
      case 'times_per_week':
        return {
          type: 'times_per_week',
          timesPerWeek: Math.max(1, Math.min(7, timesPerWeek)),
        };
      case 'every_n_days':
        return { type: 'every_n_days', intervalDays: Math.max(2, intervalDays) };
      case 'monthly_dates':
        return { type: 'monthly_dates', monthDays: parsedMonthDays };
    }
  }, [scheduleType, weekdays, timesPerWeek, intervalDays, parsedMonthDays]);

  const duplicateWarning = useMemo(() => {
    const trimmed = name.trim().toLowerCase();
    if (!trimmed) return false;
    return habits.some(
      (h) =>
        h.status !== 'deleted' &&
        h.id !== habitToEdit?.id &&
        h.name.trim().toLowerCase() === trimmed
    );
  }, [habits, name, habitToEdit]);

  const orderedWeekdays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
  }, [weekStart]);

  const toggleWeekday = (dow: number) => {
    setWeekdays((prev) =>
      prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > 60) {
      setError('Habit name must be between 1 and 60 characters.');
      return;
    }
    if (scheduleType === 'weekdays' && weekdays.length === 0) {
      setError('Select at least one weekday for this schedule.');
      return;
    }
    if (scheduleType === 'monthly_dates' && parsedMonthDays.length === 0) {
      setError('Enter at least one valid day of the month (1–31).');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const reminderDays =
        builtSchedule.type === 'weekdays'
          ? builtSchedule.weekdays
          : [0, 1, 2, 3, 4, 5, 6];

      if (habitToEdit) {
        await updateHabit(habitToEdit.id, {
          name: trimmed,
          description,
          categoryId,
          schedule: builtSchedule,
          targetPerDay,
          startDate,
          reminder: {
            enabled: reminderEnabled,
            time: reminderTime,
            days: reminderDays,
          },
        });
      } else {
        await createHabit({
          name: trimmed,
          description,
          categoryId,
          schedule: builtSchedule,
          targetPerDay,
          startDate,
          reminder: {
            enabled: reminderEnabled,
            time: reminderTime,
            days: reminderDays,
          },
        });
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save habit.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const created = await createCategory(trimmed);
    setCategoryId(created.id);
    setNewCategoryName('');
    setAddingCategory(false);
  };

  return (
    <SheetOrDialog
      open={open}
      onClose={onClose}
      title={habitToEdit ? 'Edit habit' : 'New habit'}
      subtitle={
        habitToEdit
          ? 'Updates apply from today forward. Past days will not change.'
          : 'Define a realistic daily or weekly rhythm.'
      }
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="habit-editor-form" disabled={saving}>
            {saving
              ? 'Saving...'
              : habitToEdit
                ? 'Save changes'
                : 'Create habit'}
          </Button>
        </div>
      }
    >
      <form
        id="habit-editor-form"
        onSubmit={handleSave}
        className="flex flex-col gap-5"
      >
        <div>
          <Input
            label="Habit name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="e.g., 20-minute quiet reading"
            error={error ?? undefined}
          />
          {duplicateWarning && !error && (
            <p className="mt-1 text-[12px] text-[var(--warning)]">
              You already have an active habit with this name.
            </p>
          )}
        </div>

        <TextArea
          label="Intention or cue (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Where or when this fits in your day"
        />

        <div className="flex flex-col gap-2">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Select
                label="Category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                options={categories.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddingCategory((v) => !v)}
              aria-label="Create new category"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              New
            </Button>
          </div>

          {addingCategory && (
            <div className="flex items-end gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-3">
              <div className="flex-1">
                <Input
                  label="New category name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g., Sleep"
                />
              </div>
              <Button
                type="button"
                size="md"
                onClick={handleCreateCategory}
                disabled={!newCategoryName.trim()}
              >
                Add
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--text)]">
              Schedule
            </span>
            <span className="text-[12px] font-medium text-[var(--accent-deep)]">
              {formatScheduleSummary(builtSchedule, weekStart)}
            </span>
          </div>

          <Select
            aria-label="Schedule frequency"
            value={scheduleType}
            onChange={(e) =>
              setScheduleType(e.target.value as HabitSchedule['type'])
            }
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekdays', label: 'Specific weekdays' },
              { value: 'times_per_week', label: 'X times per week (flexible)' },
              { value: 'every_n_days', label: 'Every N days' },
              { value: 'monthly_dates', label: 'Monthly on selected dates' },
            ]}
          />

          {scheduleType === 'weekdays' && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {orderedWeekdays.map((dow) => {
                const selected = weekdays.includes(dow);
                return (
                  <button
                    key={dow}
                    type="button"
                    onClick={() => toggleWeekday(dow)}
                    aria-pressed={selected}
                    className={`min-h-[40px] min-w-[44px] rounded-[10px] border px-2.5 text-[13px] font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent-deep)] bg-[var(--accent-deep)] text-[#FFFFFF] dark:text-[#111713]'
                        : 'border-[var(--border)] bg-[var(--card)] text-[var(--text)]'
                    }`}
                  >
                    {getWeekdayShortLabel(dow)}
                  </button>
                );
              })}
            </div>
          )}

          {scheduleType === 'times_per_week' && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[14px] text-[var(--text)]">
                Target completions per week
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setTimesPerWeek((v) => Math.max(1, v - 1))}
                  aria-label="Decrease weekly target"
                >
                  −
                </Button>
                <span className="w-8 text-center font-display text-[16px] font-semibold tabular-nums">
                  {timesPerWeek}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setTimesPerWeek((v) => Math.min(7, v + 1))}
                  aria-label="Increase weekly target"
                >
                  +
                </Button>
              </div>
            </div>
          )}

          {scheduleType === 'every_n_days' && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[14px] text-[var(--text)]">
                Repeat every N days
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIntervalDays((v) => Math.max(2, v - 1))}
                  aria-label="Decrease day interval"
                >
                  −
                </Button>
                <span className="w-8 text-center font-display text-[16px] font-semibold tabular-nums">
                  {intervalDays}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIntervalDays((v) => Math.min(30, v + 1))}
                  aria-label="Increase day interval"
                >
                  +
                </Button>
              </div>
            </div>
          )}

          {scheduleType === 'monthly_dates' && (
            <Input
              label="Dates of month (comma-separated, 1–31)"
              value={monthDaysText}
              onChange={(e) => setMonthDaysText(e.target.value)}
              placeholder="1, 15, 28"
            />
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-medium text-[var(--text)]">
              Daily target count
            </label>
            <div className="flex min-h-[44px] items-center justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] px-3">
              <span className="text-[14px] text-[var(--text-muted)]">
                {targetPerDay === 1 ? 'Single check-off' : `${targetPerDay} per day`}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTargetPerDay((v) => Math.max(1, v - 1))}
                  aria-label="Decrease daily target"
                  className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--card)] text-[var(--text)] cursor-pointer"
                >
                  −
                </button>
                <span className="w-7 text-center text-[15px] font-semibold tabular-nums">
                  {targetPerDay}
                </span>
                <button
                  type="button"
                  onClick={() => setTargetPerDay((v) => Math.min(20, v + 1))}
                  aria-label="Increase daily target"
                  className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--card)] text-[var(--text)] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <Input
            label="Start date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-[var(--accent-deep)]" strokeWidth={1.75} />
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Habit reminder
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Fires while app or PWA is open
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {reminderEnabled && (
              <input
                type="time"
                aria-label="Reminder time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="min-h-[38px] rounded-[10px] border border-[var(--border)] bg-[var(--card)] px-2.5 text-[14px] text-[var(--text)] tabular-nums"
              />
            )}
            <button
              type="button"
              role="switch"
              aria-checked={reminderEnabled}
              aria-label="Toggle habit reminder"
              onClick={() => setReminderEnabled((v) => !v)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                reminderEnabled
                  ? 'bg-[var(--accent-deep)]'
                  : 'bg-[var(--border)]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  reminderEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </form>
    </SheetOrDialog>
  );
}
