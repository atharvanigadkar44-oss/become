import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Download,
  FolderPlus,
  HardDriveDownload,
  MonitorDown,
  Pencil,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  MotionOverride,
  ScoreWindow,
  ThemeMode,
} from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { getSupportedTimezones, formatShortDate } from '../../lib/dates';
import {
  exportDayRecordsToCsv,
  serializeBackupPayload,
  triggerFileDownload,
  validateAndPreviewBackup,
  type BackupPreview,
} from '../../lib/backup';
import {
  getNotificationPermissionState,
  isNotificationsSupported,
  requestNotificationPermission,
  sendTestNotification,
} from '../../lib/notifications';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  AppBlurText,
  AppFadeContent,
  AppMagnet,
} from '../../components/motion';
import {
  Button,
  Card,
  Input,
  Segmented,
  Select,
} from '../../components/ui';
import { ConfirmDialog, SheetOrDialog } from '../../components/ui/ModalAndSheet';

export function SettingsScreen({
  onOpenHabitManager,
  onOpenAchievements,
}: {
  onOpenHabitManager: () => void;
  onOpenAchievements: () => void;
}) {
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const habits = useAppStore((s) => s.habits);
  const habitVersions = useAppStore((s) => s.habitVersions);
  const pauseIntervals = useAppStore((s) => s.pauseIntervals);
  const dayRecords = useAppStore((s) => s.dayRecords);
  const achievements = useAppStore((s) => s.achievements);
  const backupSnapshots = useAppStore((s) => s.backupSnapshots);
  const todayKey = useAppStore((s) => s.todayKey);

  const updateSettings = useAppStore((s) => s.updateSettings);
  const createCategory = useAppStore((s) => s.createCategory);
  const renameCategory = useAppStore((s) => s.renameCategory);
  const deleteCategory = useAppStore((s) => s.deleteCategory);
  const importBackup = useAppStore((s) => s.importBackup);
  const loadDemoData = useAppStore((s) => s.loadDemoData);
  const removeDemoData = useAppStore((s) => s.removeDemoData);
  const clearAllData = useAppStore((s) => s.clearAllData);
  const showMessageToast = useAppStore((s) => s.showMessageToast);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  const [nameDraft, setNameDraft] = useState(settings.name);
  const [notifStatus, setNotifStatus] = useState(getNotificationPermissionState);
  const [notifTestResult, setNotifTestResult] = useState<string | null>(null);

  const [newCatName, setNewCatName] = useState('');
  const [editingCat, setEditingCat] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deletingCat, setDeletingCat] = useState<{
    id: string;
    name: string;
    reassignTo: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<BackupPreview | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const timezones = useMemo(() => getSupportedTimezones(), []);
  const hasDemoData = useMemo(
    () => habits.some((h) => h.id.startsWith('demo-')),
    [habits]
  );

  const handleExportJson = () => {
    const payload = serializeBackupPayload({
      settings,
      categories,
      habits,
      habitVersions,
      pauseIntervals,
      dayRecords,
      achievements,
    });
    triggerFileDownload(
      `becoming-backup-${todayKey}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    showMessageToast('JSON backup exported.');
  };

  const handleExportCsv = () => {
    const csv = exportDayRecordsToCsv(dayRecords);
    triggerFileDownload(
      `becoming-records-${todayKey}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    showMessageToast('CSV records exported.');
  };

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const preview = validateAndPreviewBackup(text);
    setImportPreview(preview);
    setImportMode('merge');
  };

  const handleToggleNotifications = async () => {
    if (!settings.notificationsEnabled) {
      const perm = await requestNotificationPermission();
      setNotifStatus(perm);
      if (perm === 'granted') {
        await updateSettings({ notificationsEnabled: true });
      } else {
        setNotifTestResult(
          perm === 'denied'
            ? 'Browser notifications are blocked in site settings.'
            : 'Notification permission was not granted.'
        );
      }
    } else {
      await updateSettings({ notificationsEnabled: false });
    }
  };

  return (
    <div className="mx-auto max-w-[900px] px-4 pt-6 pb-10 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[var(--text-muted)]">
            Preferences, habits, and local backups
          </p>
          <AppBlurText
            text="Settings"
            as="h1"
            className="font-display text-[26px] font-semibold leading-[1.15] text-[var(--text)] sm:text-[32px]"
          />
        </div>

        <div className="flex items-center gap-2">
          {!isInstalled && isInstallable && (
            <Button size="sm" onClick={() => void install()}>
              <MonitorDown className="h-4 w-4" strokeWidth={1.75} />
              Install app
            </Button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIosGuideOpen(true)}
            >
              Install on iOS
            </Button>
          )}
        </div>
      </header>

      <AppFadeContent effect="fade" duration={0.45} className="flex flex-col gap-6">
        {/* Profile & Appearance */}
        <Card className="flex flex-col gap-5">
          <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
            Profile & Appearance
          </h2>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <Input
                label="Display name"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Your first name (optional)"
              />
            </div>
            <Button
              variant="secondary"
              onClick={async () => {
                await updateSettings({ name: nameDraft.trim() });
                showMessageToast('Name saved.');
              }}
            >
              Save name
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">Theme</p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Warm ivory light or deep forest dark
              </p>
            </div>
            <AppMagnet>
              <Segmented<ThemeMode>
                ariaLabel="Theme preference"
                value={settings.theme}
                onChange={(val) => void updateSettings({ theme: val })}
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                  { value: 'system', label: 'System' },
                ]}
              />
            </AppMagnet>
          </div>
        </Card>

        {/* Time, Schedule & Streaks */}
        <Card className="flex flex-col gap-5">
          <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
            Time & Consistency Rules
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Timezone"
              value={settings.timezone}
              onChange={(e) => void updateSettings({ timezone: e.target.value })}
              options={timezones.map((tz) => ({ value: tz, label: tz }))}
            />

            <Select
              label="Day rollover hour"
              value={String(settings.rolloverHour)}
              onChange={(e) =>
                void updateSettings({ rolloverHour: Number(e.target.value) })
              }
              options={[
                { value: '0', label: '12:00 AM (midnight)' },
                { value: '1', label: '1:00 AM' },
                { value: '2', label: '2:00 AM' },
                { value: '3', label: '3:00 AM' },
                { value: '4', label: '4:00 AM' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Week starts on
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Affects calendars and weekly flexible targets
              </p>
            </div>
            <Segmented<0 | 1>
              ariaLabel="Week start day"
              value={settings.weekStart}
              onChange={(val) => void updateSettings({ weekStart: val })}
              options={[
                { value: 1, label: 'Monday' },
                { value: 0, label: 'Sunday' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Daily streak threshold
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Minimum daily completion required to extend your overall streak
              </p>
            </div>
            <Segmented<100 | 80>
              ariaLabel="Daily streak threshold"
              value={settings.streakThreshold}
              onChange={(val) => void updateSettings({ streakThreshold: val })}
              options={[
                { value: 100, label: '100% (Strict)' },
                { value: 80, label: '80% (Flexible)' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Default analytics window
              </p>
            </div>
            <Segmented<ScoreWindow>
              ariaLabel="Default analytics window"
              value={settings.scoreWindowDefault}
              onChange={(val) =>
                void updateSettings({ scoreWindowDefault: val })
              }
              options={[
                { value: 7, label: '7d' },
                { value: 30, label: '30d' },
                { value: 90, label: '90d' },
                { value: 'all', label: 'All' },
              ]}
            />
          </div>
        </Card>

        {/* Notifications */}
        <Card className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--accent-deep)]" strokeWidth={1.75} />
            <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
              Reminders & Notifications
            </h2>
          </div>

          {!isNotificationsSupported() || notifStatus === 'unsupported' ? (
            <p className="text-[14px] text-[var(--text-muted)]">
              Web notifications are not supported in this browser context (for
              example, some mobile browsers outside an installed Home Screen PWA).
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[14px] font-medium text-[var(--text)]">
                    Enable habit reminders
                  </p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Permission status:{' '}
                    <span className="font-medium capitalize text-[var(--text)]">
                      {notifStatus}
                    </span>{' '}
                    · Scheduled reminders fire while the app or PWA is running.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      const res = await sendTestNotification();
                      setNotifStatus(getNotificationPermissionState());
                      setNotifTestResult(res.message);
                    }}
                  >
                    Send test notification
                  </Button>
                  <Button
                    variant={
                      settings.notificationsEnabled ? 'primary' : 'secondary'
                    }
                    size="sm"
                    onClick={() => void handleToggleNotifications()}
                  >
                    {settings.notificationsEnabled ? 'Enabled' : 'Enable'}
                  </Button>
                </div>
              </div>

              {notifStatus === 'denied' && (
                <p className="text-[13px] text-[var(--danger)]">
                  Notifications are currently blocked for this site. Open your
                  browser&apos;s site permissions to allow notifications.
                </p>
              )}

              {notifTestResult && (
                <p className="text-[13px] text-[var(--accent-deep)]">
                  {notifTestResult}
                </p>
              )}

              {settings.notificationsEnabled && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                  <div>
                    <p className="text-[14px] font-medium text-[var(--text)]">
                      Daily evening check-in
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Gentle reminder for remaining habits
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {settings.dailySummaryEnabled && (
                      <input
                        type="time"
                        aria-label="Daily summary time"
                        value={settings.dailySummaryTime}
                        onChange={(e) =>
                          void updateSettings({
                            dailySummaryTime: e.target.value,
                          })
                        }
                        className="min-h-[38px] rounded-[10px] border border-[var(--border)] bg-[var(--bg-soft)] px-2.5 text-[14px] tabular-nums"
                      />
                    )}
                    <Button
                      variant={
                        settings.dailySummaryEnabled ? 'primary' : 'secondary'
                      }
                      size="sm"
                      onClick={() =>
                        void updateSettings({
                          dailySummaryEnabled: !settings.dailySummaryEnabled,
                        })
                      }
                    >
                      {settings.dailySummaryEnabled ? 'On' : 'Off'}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>

        {/* Motion, Haptics & AI */}
        <Card className="flex flex-col gap-5">
          <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
            Motion, Feedback & Coaching
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Animations
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Auto respects your system prefers-reduced-motion setting
              </p>
            </div>
            <Segmented<MotionOverride>
              ariaLabel="Animation preference"
              value={settings.motionOverride}
              onChange={(val) => void updateSettings({ motionOverride: val })}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'reduced', label: 'Reduced' },
                { value: 'off', label: 'Off' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Milestone particles
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Subtle floating particles on the Milestones gallery
              </p>
            </div>
            <Button
              variant={settings.particlesEnabled ? 'primary' : 'secondary'}
              size="sm"
              onClick={() =>
                void updateSettings({
                  particlesEnabled: !settings.particlesEnabled,
                })
              }
            >
              {settings.particlesEnabled ? 'On' : 'Off'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Haptic feedback
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Brief subtle vibration when supported on mobile devices
              </p>
            </div>
            <Button
              variant={settings.hapticsEnabled ? 'primary' : 'secondary'}
              size="sm"
              onClick={() =>
                void updateSettings({
                  hapticsEnabled: !settings.hapticsEnabled,
                })
              }
            >
              {settings.hapticsEnabled ? 'On' : 'Off'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Written AI coaching narrative
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Optional narrative generated from aggregated stats only (never raw notes)
              </p>
            </div>
            <Button
              variant={settings.aiCoachingEnabled ? 'primary' : 'secondary'}
              size="sm"
              onClick={() =>
                void updateSettings({
                  aiCoachingEnabled: !settings.aiCoachingEnabled,
                })
              }
            >
              {settings.aiCoachingEnabled ? 'Connected' : 'Off'}
            </Button>
          </div>
        </Card>

        {/* Habits & Categories */}
        <Card className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
                Habits & Categories
              </h2>
              <p className="text-[13px] text-[var(--text-muted)]">
                Reorder, pause, archive, or customize your categories
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={onOpenAchievements}>
                Milestones
              </Button>
              <Button variant="secondary" size="sm" onClick={onOpenHabitManager}>
                <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
                Manage habits
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[200px] flex-1">
              <Input
                label="Add custom category"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g., Sleep, Language"
              />
            </div>
            <Button
              variant="secondary"
              disabled={!newCatName.trim()}
              onClick={async () => {
                await createCategory(newCatName);
                setNewCatName('');
                showMessageToast('Category created.');
              }}
            >
              <FolderPlus className="h-4 w-4" strokeWidth={1.75} />
              Add
            </Button>
          </div>

          <ul className="divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)]">
            {categories.map((cat) => (
              <li
                key={cat.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="text-[14px] font-medium text-[var(--text)]">
                  {cat.name}{' '}
                  {cat.isDefault && (
                    <span className="text-[12px] font-normal text-[var(--text-muted)]">
                      · Default
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCat({ id: cat.id, name: cat.name })
                    }
                    aria-label={`Rename ${cat.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                  {!cat.isDefault && categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const fallback =
                          categories.find((c) => c.id !== cat.id)?.id ?? '';
                        setDeletingCat({
                          id: cat.id,
                          name: cat.name,
                          reassignTo: fallback,
                        });
                      }}
                      aria-label={`Delete ${cat.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--danger)] hover:bg-[var(--bg-soft)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>

        {/* Data Management & Privacy */}
        <Card className="flex flex-col gap-5">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-deep)]"
              strokeWidth={1.75}
            />
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
                Data & Privacy
              </h2>
              <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                All habit records, history snapshots, and settings stay stored
                locally on this device in IndexedDB. Cloud sync is not enabled
                in this offline-first build—use file export for portable backups.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" onClick={handleExportJson}>
              <Download className="h-4 w-4" strokeWidth={1.75} />
              Export JSON
            </Button>
            <Button variant="secondary" onClick={handleExportCsv}>
              <HardDriveDownload className="h-4 w-4" strokeWidth={1.75} />
              Export CSV
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" strokeWidth={1.75} />
              Import backup
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleFileChosen(e)}
              className="hidden"
            />
          </div>

          {backupSnapshots.length > 0 && (
            <div>
              <h3 className="mb-2 text-[13px] font-semibold text-[var(--text)]">
                Automatic local restore points (last 7)
              </h3>
              <ul className="divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)]">
                {backupSnapshots.map((snap) => (
                  <li
                    key={snap.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]"
                  >
                    <div>
                      <span className="font-medium text-[var(--text)]">
                        {formatShortDate(snap.dayKey)}
                      </span>
                      <span className="ml-2 text-[var(--text-muted)] tabular-nums">
                        {snap.habitCount} habits · {snap.recordCount} records
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const preview = validateAndPreviewBackup(
                          snap.payloadJson
                        );
                        setImportPreview(preview);
                        setImportMode('replace');
                      }}
                    >
                      Preview restore
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                Sample practice dataset
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Load 5 realistic habits with 38 days of history to explore Analytics & Coach
              </p>
            </div>
            {hasDemoData ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await removeDemoData();
                  showMessageToast('Demo data removed.');
                }}
              >
                Remove demo data
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await loadDemoData();
                  showMessageToast('Demo dataset loaded.');
                }}
              >
                Load demo data
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <div>
              <p className="text-[14px] font-medium text-[var(--danger)]">
                Erase all local data
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                Permanently deletes all habits, history, achievements, and custom categories
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmClearOpen(true)}
            >
              Clear all data
            </Button>
          </div>
        </Card>

        {/* About */}
        <Card padding="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
            <span>
              <strong className="text-[var(--text)]">Becoming</strong> · Daily
              Habit Tracker & Consistency Analyzer
            </span>
            <span className="tabular-nums">v1.0.0 · Local-first IndexedDB</span>
          </div>
        </Card>
      </AppFadeContent>

      {/* Rename Category */}
      <SheetOrDialog
        open={Boolean(editingCat)}
        onClose={() => setEditingCat(null)}
        title="Rename category"
        maxWidth="max-w-sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingCat(null)}>
              Cancel
            </Button>
            <Button
              disabled={!editingCat?.name.trim()}
              onClick={async () => {
                if (editingCat) {
                  await renameCategory(editingCat.id, editingCat.name);
                  setEditingCat(null);
                  showMessageToast('Category renamed.');
                }
              }}
            >
              Save
            </Button>
          </div>
        }
      >
        {editingCat && (
          <Input
            label="Category name"
            value={editingCat.name}
            onChange={(e) =>
              setEditingCat({ ...editingCat, name: e.target.value })
            }
          />
        )}
      </SheetOrDialog>

      {/* Delete Category & Reassign */}
      <SheetOrDialog
        open={Boolean(deletingCat)}
        onClose={() => setDeletingCat(null)}
        title={`Delete "${deletingCat?.name ?? ''}"?`}
        subtitle="Past history snapshots keep their original category labels."
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeletingCat(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (deletingCat) {
                  await deleteCategory(deletingCat.id, deletingCat.reassignTo);
                  setDeletingCat(null);
                  showMessageToast('Category deleted and habits reassigned.');
                }
              }}
            >
              Delete & reassign
            </Button>
          </div>
        }
      >
        {deletingCat && (
          <Select
            label="Reassign existing habits in this category to"
            value={deletingCat.reassignTo}
            onChange={(e) =>
              setDeletingCat({ ...deletingCat, reassignTo: e.target.value })
            }
            options={categories
              .filter((c) => c.id !== deletingCat.id)
              .map((c) => ({ value: c.id, label: c.name }))}
          />
        )}
      </SheetOrDialog>

      {/* Import Preview Sheet */}
      <SheetOrDialog
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title="Restore backup"
        maxWidth="max-w-md"
        footer={
          importPreview?.valid ? (
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setImportPreview(null)}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  if (!importPreview.payload) return;
                  if (importMode === 'replace') {
                    setConfirmReplaceOpen(true);
                  } else {
                    await importBackup(importPreview.payload, 'merge');
                    setImportPreview(null);
                    showMessageToast('Backup merged successfully.');
                  }
                }}
              >
                {importMode === 'replace' ? 'Replace data...' : 'Merge backup'}
              </Button>
            </div>
          ) : (
            <div className="flex justify-end">
              <Button onClick={() => setImportPreview(null)}>Close</Button>
            </div>
          )
        }
      >
        {importPreview &&
          (importPreview.valid ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-3.5 text-[13px] tabular-nums">
                <p className="font-semibold text-[var(--text)]">
                  Valid Becoming backup
                </p>
                <p className="mt-1 text-[var(--text-muted)]">
                  {importPreview.habitCount} habits · {importPreview.recordCount}{' '}
                  day records · {importPreview.categoryCount} categories
                </p>
                {importPreview.dateRange && (
                  <p className="mt-0.5 text-[var(--text-muted)]">
                    Range: {formatShortDate(importPreview.dateRange.from)} –{' '}
                    {formatShortDate(importPreview.dateRange.to)}
                  </p>
                )}
              </div>

              <Segmented<'merge' | 'replace'>
                ariaLabel="Restore mode"
                value={importMode}
                onChange={setImportMode}
                options={[
                  { value: 'merge', label: 'Merge with current' },
                  { value: 'replace', label: 'Replace all data' },
                ]}
              />

              <p className="text-[12px] text-[var(--text-muted)]">
                A safety snapshot of your current workspace is saved automatically
                before applying.
              </p>
            </div>
          ) : (
            <p className="text-[14px] text-[var(--danger)]">
              {importPreview.error}
            </p>
          ))}
      </SheetOrDialog>

      <ConfirmDialog
        open={confirmReplaceOpen}
        onClose={() => setConfirmReplaceOpen(false)}
        onConfirm={async () => {
          if (importPreview?.payload) {
            await importBackup(importPreview.payload, 'replace');
            setImportPreview(null);
            showMessageToast('Backup restored.');
          }
        }}
        title="Replace all current data?"
        description="This replaces your current habits and records with the selected backup (a safety restore point is saved automatically)."
        confirmLabel="Replace data"
        destructive={true}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          await clearAllData();
          showMessageToast('All local data cleared.');
        }}
        title="Clear all local data?"
        description="This permanently erases all habits, history, reports, and milestones on this device."
        confirmLabel="Erase everything"
        destructive={true}
        requiredPhrase="ERASE"
      />

      <SheetOrDialog
        open={iosGuideOpen}
        onClose={() => setIosGuideOpen(false)}
        title="Install on iPhone or iPad"
        maxWidth="max-w-sm"
        footer={
          <div className="flex justify-end">
            <Button onClick={() => setIosGuideOpen(false)}>Close</Button>
          </div>
        }
      >
        <p className="text-[14px] leading-relaxed text-[var(--text-muted)]">
          1. Tap the <strong className="text-[var(--text)]">Share</strong> icon
          in Safari&apos;s toolbar.
          <br />
          2. Scroll down and tap{' '}
          <strong className="text-[var(--text)]">Add to Home Screen</strong>.
        </p>
      </SheetOrDialog>
    </div>
  );
}
