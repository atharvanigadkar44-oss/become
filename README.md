# Becoming — Daily Habit Tracker & Consistency Analyzer

> *"Don't just track what you do. Measure who you're becoming."*

Becoming is an offline-first, mobile-first daily habit tracker and personal consistency analyzer built with React, TypeScript, Tailwind CSS, Dexie (IndexedDB), and ReactBits motion primitives.

## Setup & Scripts

```bash
npm install
npm run dev      # Starts Express + Vite dev server on port 3000
npm run build    # Builds production bundle into dist/
npm run start    # Runs server in production mode
npm run lint     # Runs TypeScript strict check (tsc --noEmit)
npm run test     # Runs Vitest unit tests
```

## Architecture

- `src/app/` — Root shell (`AppShell`), route code-splitting, Dock navigation, theme/rollover orchestration
- `src/features/` — Feature views (`onboarding`, `today`, `habits`, `history`, `analytics`, `achievements`, `coach`, `settings`)
- `src/components/` — Design system UI primitives (`ui`), themed SVG charts (`charts`), and motion wrapper layer (`motion`)
- `src/lib/` — Pure domain engines (`dates`, `schedule`, `scoring`, `streaks`, `insights`, `achievements`, `backup`, `notifications`) and Dexie persistence (`db`)
- `src/reactbits/` — Official ReactBits JS+CSS component sources wrapped via TypeScript declarations
- `server.ts` — Express server providing Vite middleware and optional `/api/coach` Gemini narrative endpoint

## Scoring Formula

- **Daily Score**: `completed_scheduled_slots / eligible_scheduled_slots`
- **Eligible Slots**: Excludes unscheduled days, paused intervals, dates before a habit's start date, and explicitly skipped days. Zero-eligible days are excluded rather than counted as `0%`.
- **Flexible Weekly Habits (`X per week`)**: Capped at `X` eligible slots per week; extra completions do not inflate scores above 100%.
- **Window Score (7 / 30 / 90 / All)**: `round((sum(completed_slots) / sum(eligible_slots)) * 100)`.
- **Rating Thresholds**: Starting (0–39%), Building (40–59%), Steady (60–74%), Strong (75–89%), Exceptional (90–100%).

## Data Model & History Integrity

All data lives locally on your device in IndexedDB (`BecomingDB`):
- `habits`, `habitVersions`, `pauseIntervals`, `dayRecords`, `categories`, `achievements`, `settings`, `insightReports`, `backupSnapshots`.
- Editing a habit writes a new `HabitVersion` starting from today; past days always evaluate against the version in force on that date and `DayRecord.snapshot`, preserving historical accuracy even when habits are renamed, paused, rescheduled, or deleted.

## Known Platform Limitations

- **Notifications**: Web Notifications fire reliably while the app or installed PWA is active and open; background delivery when completely closed depends on OS/browser support and is not guaranteed across all browsers (notably non-installed iOS Safari contexts).
- **Cloud Backup**: This build is local-first with zero external account lock-in. Use JSON/CSV export and automatic 7-day local snapshots in Settings for portable backups.
