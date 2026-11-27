import React, { useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Habit } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { formatScheduleSummary } from '../../lib/schedule';
import { addDaysToKey } from '../../lib/dates';
import { Button, EmptyState, Input } from '../../components/ui';
import { ConfirmDialog, SheetOrDialog } from '../../components/ui/ModalAndSheet';

export function HabitManagerSheet({
  open,
  onClose,
  onCreateNew,
  onEditHabit,
}: {
  open: boolean;
  onClose: () => void;
  onCreateNew: () => void;
  onEditHabit: (h: Habit) => void;
}) {
  const habits = useAppStore((s) => s.habits);
  const todayKey = useAppStore((s) => s.todayKey);
  const weekStart = useAppStore((s) => s.settings.weekStart);
  const reorderHabits = useAppStore((s) => s.reorderHabits);
  const pauseHabit = useAppStore((s) => s.pauseHabit);
  const resumeHabit = useAppStore((s) => s.resumeHabit);
  const archiveHabit = useAppStore((s) => s.archiveHabit);
  const unarchiveHabit = useAppStore((s) => s.unarchiveHabit);
  const deleteHabit = useAppStore((s) => s.deleteHabit);

  const [dragId, setDragId] = useState<string | null>(null);
  const [pauseTarget, setPauseTarget] = useState<Habit | null>(null);
  const [pauseResumeDate, setPauseResumeDate] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<{
    habit: Habit;
    mode: 'keep-history' | 'wipe-records';
  } | null>(null);

  const visibleHabits = habits.filter((h) => h.status !== 'deleted');
  const activeOrPaused = visibleHabits.filter((h) => h.status !== 'archived');
  const archived = visibleHabits.filter((h) => h.status === 'archived');

  const moveHabit = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= activeOrPaused.length) return;
    const copy = [...activeOrPaused];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, removed);
    await reorderHabits([...copy, ...archived].map((h) => h.id));
  };

  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      return;
    }
    const fromIdx = activeOrPaused.findIndex((h) => h.id === dragId);
    const toIdx = activeOrPaused.findIndex((h) => h.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const copy = [...activeOrPaused];
    const [removed] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, removed);
    setDragId(null);
    await reorderHabits([...copy, ...archived].map((h) => h.id));
  };

  return (
    <>
      <SheetOrDialog
        open={open}
        onClose={onClose}
        title="Manage habits"
        subtitle="Reorder, pause, archive, or remove habits. Past history stays intact."
        maxWidth="max-w-2xl"
        footer={
          <div className="flex items-center justify-between gap-3">
            <Button variant="secondary" onClick={onClose}>
              Done
            </Button>
            <Button
              onClick={() => {
                onClose();
                onCreateNew();
              }}
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              New habit
            </Button>
          </div>
        }
      >
        {visibleHabits.length === 0 ? (
          <EmptyState
            title="No habits yet"
            description="Create your first habit to start measuring your daily rhythm."
            actionLabel="Add habit"
            onAction={() => {
              onClose();
              onCreateNew();
            }}
          />
        ) : (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              {activeOrPaused.map((habit, idx) => (
                <div
                  key={habit.id}
                  draggable
                  onDragStart={() => setDragId(habit.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => void handleDrop(habit.id)}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-3"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="cursor-grab text-[var(--text-muted)]"
                    >
                      <GripVertical className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[15px] font-medium text-[var(--text)]">
                          {habit.name}
                        </p>
                        {habit.status === 'paused' && (
                          <span className="text-[12px] font-medium text-[var(--warning)]">
                            · Paused
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[12px] text-[var(--text-muted)]">
                        {habit.categoryName} ·{' '}
                        {formatScheduleSummary(habit.schedule, weekStart)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void moveHabit(idx, -1)}
                      aria-label={`Move ${habit.name} up`}
                      className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--card)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeOrPaused.length - 1}
                      onClick={() => void moveHabit(idx, 1)}
                      aria-label={`Move ${habit.name} down`}
                      className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--card)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditHabit(habit);
                      }}
                      aria-label={`Edit ${habit.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--card)] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    {habit.status === 'paused' ? (
                      <button
                        type="button"
                        onClick={() => void resumeHabit(habit.id)}
                        aria-label={`Resume ${habit.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--accent-deep)] hover:bg-[var(--card)] cursor-pointer"
                      >
                        <Play className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setPauseTarget(habit);
                          setPauseResumeDate(addDaysToKey(todayKey, 7));
                        }}
                        aria-label={`Pause ${habit.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--card)] cursor-pointer"
                      >
                        <Pause className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void archiveHabit(habit.id)}
                      aria-label={`Archive ${habit.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--card)] cursor-pointer"
                    >
                      <Archive className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ habit, mode: 'keep-history' })
                      }
                      aria-label={`Delete ${habit.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--danger)] hover:bg-[var(--card)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {archived.length > 0 && (
              <div>
                <h3 className="mb-2 text-[13px] font-medium text-[var(--text-muted)]">
                  Archived ({archived.length})
                </h3>
                <div className="flex flex-col gap-2">
                  {archived.map((habit) => (
                    <div
                      key={habit.id}
                      className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-[var(--text)]">
                          {habit.name}
                        </p>
                        <p className="text-[12px] text-[var(--text-muted)]">
                          {habit.categoryName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void unarchiveHabit(habit.id)}
                        >
                          Restore
                        </Button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ habit, mode: 'keep-history' })
                          }
                          aria-label={`Delete ${habit.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--danger)] hover:bg-[var(--bg-soft)] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SheetOrDialog>

      <SheetOrDialog
        open={Boolean(pauseTarget)}
        onClose={() => setPauseTarget(null)}
        title={`Pause "${pauseTarget?.name ?? ''}"`}
        subtitle="Paused days do not count against your consistency score or break streaks."
        maxWidth="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setPauseTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              onClick={async () => {
                if (pauseTarget) {
                  await pauseHabit(pauseTarget.id, null);
                  setPauseTarget(null);
                }
              }}
            >
              Pause indefinitely
            </Button>
            <Button
              onClick={async () => {
                if (pauseTarget) {
                  await pauseHabit(pauseTarget.id, pauseResumeDate || null);
                  setPauseTarget(null);
                }
              }}
            >
              Pause until date
            </Button>
          </div>
        }
      >
        <Input
          label="Optional auto-resume through date"
          type="date"
          min={todayKey}
          value={pauseResumeDate}
          onChange={(e) => setPauseResumeDate(e.target.value)}
          hint="The habit remains paused through this date and resumes the following day."
        />
      </SheetOrDialog>

      <SheetOrDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Remove "${deleteTarget?.habit.name ?? ''}"`}
        maxWidth="max-w-md"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            {deleteTarget?.mode === 'keep-history' ? (
              <Button
                variant="danger"
                onClick={async () => {
                  if (deleteTarget) {
                    await deleteHabit(deleteTarget.habit.id, 'keep-history');
                    setDeleteTarget(null);
                  }
                }}
              >
                Delete & keep history
              </Button>
            ) : null}
          </div>
        }
      >
        {deleteTarget && (
          <div className="flex flex-col gap-4">
            <p className="text-[14px] leading-relaxed text-[var(--text-muted)]">
              By default, removing a habit removes it from Today and future schedules while keeping all past completions and snapshots intact.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  setDeleteTarget({
                    ...deleteTarget,
                    mode: 'keep-history',
                  })
                }
                className={`rounded-[12px] border p-3.5 text-left cursor-pointer ${
                  deleteTarget.mode === 'keep-history'
                    ? 'border-[var(--accent-deep)] bg-[var(--bg-soft)]'
                    : 'border-[var(--border)]'
                }`}
              >
                <p className="text-[14px] font-semibold text-[var(--text)]">
                  Delete habit and keep history (recommended)
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  Past days, heatmaps, and consistency scores remain accurate.
                </p>
              </button>
              <button
                type="button"
                onClick={() =>
                  setDeleteTarget({
                    ...deleteTarget,
                    mode: 'wipe-records',
                  })
                }
                className={`rounded-[12px] border p-3.5 text-left cursor-pointer ${
                  deleteTarget.mode === 'wipe-records'
                    ? 'border-[var(--danger)] bg-[var(--danger)]/5'
                    : 'border-[var(--border)]'
                }`}
              >
                <p className="text-[14px] font-semibold text-[var(--danger)]">
                  Delete habit and all its records
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  Permanently erases all historical completions for this habit.
                </p>
              </button>
            </div>

            {deleteTarget.mode === 'wipe-records' && (
              <ConfirmDialog
                open={true}
                onClose={() => setDeleteTarget(null)}
                onConfirm={async () => {
                  await deleteHabit(deleteTarget.habit.id, 'wipe-records');
                  setDeleteTarget(null);
                }}
                title="Permanently erase habit records?"
                description={`This will permanently delete "${deleteTarget.habit.name}" and every past record associated with it.`}
                confirmLabel="Erase permanently"
                destructive={true}
                requiredPhrase="DELETE"
              />
            )}
          </div>
        )}
      </SheetOrDialog>
    </>
  );
}
