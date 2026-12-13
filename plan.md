## Final Refined Blueprint (v3)

### 1. Tech Stack & App Identity
- **Working App Name:** `PocketMood` *(used for backup filenames `pocketmood-backup-YYYY-MM-DD.json`—easy to rename anytime)*
- **Core:** Expo SDK 58 (New Architecture, Android Dev Client), React Native 0.88, React 19, strict TypeScript, `expo-router` (`<Tabs>` with custom `tabBar` in Phase 5).
- **Storage & State:** `expo-sqlite` (`PRAGMA foreign_keys = ON`) + `zustand`.
- **Visuals & Characters:** `@shopify/react-native-skia`, `@rive-app/react-native`, `react-native-nitro-modules`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-worklets`, `react-native-svg`.
- **Pickers, Backups, Notifications & Audio:** `@react-native-community/datetimepicker`, `expo-file-system` (Phase 1 spike on `Directory.pickDirectoryAsync()` with `expo-file-system/legacy` fallback), `expo-background-task`, `expo-task-manager`, `expo-document-picker`, `expo-sharing`, `expo-notifications`, `expo-audio`, `expo-haptics`.
- **Fonts:** `@expo-google-fonts/fredoka` + `@expo-google-fonts/plus-jakarta-sans`.

---

### 2. Navigation, Screens & Celebrations

- **Tabs & Arc:** Expo Router `<Tabs>` preserves screen state and Android back behavior. Phase 2 uses a plain temporary tab bar; Phase 5 swaps in the custom **Companion Arc** `tabBar` (lightweight static/2D-pulsed orb, hides when keyboard opens, closes on hardware back press, scroll views padded at bottom).
- **Home (`/`):** Scrollable layout ordered **Calendar (Hero)** → **Active Resolutions** → **Companion Stage** (Doraemon), plus Header `"Hi, <Name>"` + compact **Mood Pill**.
- **Tasks (`/tasks`):** Filters (`All`, `Today`, `Overdue`, `Upcoming`, `Completed`), search, `+ New Task` (Title, Notes, required Date + Time Deadline).
- **Resolutions (`/resolutions`):** Create & Delete resolutions (`next_due_at`, `dismissed_until`, `updated_at`).
- **Notes (`/notes`):** One-level Folders + Ungrouped notes + search. Deleting a folder explicitly confirms that notes inside become **ungrouped** (`SET NULL`).
- **Settings (`/settings`):** Mood Theme picker, **Resolution Interval (days, default `7`)** + **Reminder Time (default `09:00` local)**, **Quiet Hours** toggle (default `23:00–07:00`, shifts/suppresses late-night task alerts), **Reduce Motion**, sound previews, **"Open System Settings"** fallback for denied permissions, weekly backup folder picker (`Directory.pickDirectoryAsync()` + keep last **5** weekly backups), **Backup Now**, **Export/Import JSON**.
- **Celebration Architecture (Fixes Rive & Skia):**
  - **Rive instances:** Only **one** persistent Rive instance on Home's Companion Stage, plus **one** root-level celebration overlay that mounts on task completion or resolution `"Yes"`, plays Doraemon's **Jump + Smile + Thumbs-Up** (`reaction = 1` or `2`), and unmounts (~2.5s).
  - **Re-trigger fix:** Always reset `reaction = 0` for one frame (`requestAnimationFrame`) before setting `reaction = 1` (or use a ViewModel Trigger) so rapid back-to-back task completions always re-fire.
  - **Two-layer Skia Rendering:**
    1. *Ambient Layer* behind screens (`pointerEvents="none"`, **cap ~60 particles**, pauses on `AppState !== 'active'`, adaptive frame pacing on weaker devices).
    2. *Confetti Pour Layer* at root **above** content (`pointerEvents="none"`, **cap ~150 particles**), mounted **only** during a ~2.5s celebration pour.

---

### 3. SQLite Schema (`PRAGMA foreign_keys = ON`)

```sql
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
-- Portable (exported): user_name, active_theme, resolution_interval_days ('7'),
--   resolution_reminder_time ('09:00'), quiet_hours_enabled ('1'),
--   quiet_start ('23:00'), quiet_end ('07:00'), reduce_motion ('0'), active_character ('doraemon')
-- Device-local (NEVER exported): onboarding_done, backup_dir_uri, last_backup_at

CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  deadline_at INTEGER,              -- Required in UI; nullable in DB
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_tasks_deadline ON tasks(deadline_at, is_completed);

CREATE TABLE resolutions (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  next_due_at INTEGER NOT NULL,     -- Single anchor at reminder_time; answered -> now + interval
  dismissed_until INTEGER,          -- Snooze (e.g. next day 09:00); never alters next_due_at
  last_answered_at INTEGER,
  last_answer TEXT                  -- 'yes' | 'no' | NULL
);

CREATE TABLE resolution_checkins (
  id TEXT PRIMARY KEY NOT NULL,
  resolution_id TEXT NOT NULL REFERENCES resolutions(id) ON DELETE CASCADE,
  answered_at INTEGER NOT NULL,
  answer TEXT NOT NULL              -- 'yes' | 'no'
);

CREATE TABLE note_folders (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  color_tag TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE notes (
  id TEXT PRIMARY KEY NOT NULL,
  folder_id TEXT REFERENCES note_folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_notes_folder ON notes(folder_id);

-- Device-local only; reconciled against OS scheduled notifications on app open
CREATE TABLE scheduled_notifications (
  id TEXT PRIMARY KEY NOT NULL,
  entity_type TEXT NOT NULL,        -- 'task' | 'resolution_day'
  entity_id TEXT NOT NULL,          -- task.id or 'YYYY-MM-DD'
  stage TEXT NOT NULL,              -- '3d' | '1d' | '1h' | 'bundle'
  trigger_at INTEGER NOT NULL,
  channel_id TEXT NOT NULL
);
CREATE INDEX idx_sched_entity ON scheduled_notifications(entity_type, entity_id);
```

---

### 4. Fixed Reminder, Notification & Backup Rules

- **Task Deadlines:** Schedule `3d`, `1d`, and `1h` before `deadline_at` (skip past stages; respect Quiet Hours; cancel on completion; use exact alarms when granted with graceful inexact fallback).
- **Resolutions (`next_due_at` + `dismissed_until`):**
  - Check-in dialog is due when `now >= next_due_at` AND `(dismissed_until IS NULL OR now >= dismissed_until)`.
  - **Dismiss:** sets `dismissed_until` to next local day (prevents repeat nagging without shifting `next_due_at`).
  - **Answer (Yes/No):** sets `next_due_at` to `now + interval_days` anchored at `resolution_reminder_time` (`09:00`).
  - **OS Push Bundling:** Group resolutions by local calendar day (`YYYY-MM-DD`) across an **8-occurrence rolling window** (e.g., *"2 resolutions to check in"* at `09:00`). Any create/delete/answer rebuilds the affected bundles cleanly.
- **Backups (`schema_version: 1`):**
  - **Export:** Whitelists only portable settings + tasks + resolutions + checkins + folders + notes. Excludes `scheduled_notifications` and device-local settings (`onboarding_done`, `backup_dir_uri`, `last_backup_at`).
  - **Import:** **Merge** inserts missing IDs only (never overwrites or resurrects deleted items if skipped); **Replace** wipes portable tables and loads snapshot. Both immediately reschedule all notifications onto the current device.
  - **Weekly Retention:** Keeps the last **5** `pocketmood-backup-*.json` files in the SAF folder; foreground overdue check catches missed Android WorkManager runs.

---

### 5. Theme Tokens (High-Contrast Checked Starting Values)

| Theme | Accessible Text / Primary / Surfaces | Ambient (~60 cap) + Confetti (~150 cap) | Channel |
|---|---|---|---|
| **Default Pink** | **Per-page Bg:** Home `#FFE4EC` · Tasks `#FFD6E4` · Resolutions `#FFC4D6` · Notes `#FFF0F5` · Settings `#F9CADC`<br>Text `#4A081E` · Primary `#8E123B` · Surface `#FFFFFFE0` | Chroma-keyed treats sprite sheet (cakes, candies, ice cream) + pastel candy confetti pour | `theme_pink_v1` |
| **Joy** | Bg `#FFF9DB` · Surface `#FFFFFFEB` · Text `#3A2618` · Primary `#9A3412` · Accent `#FFBE0B` | Soft sunbeams + sparkles + gold/ribbon confetti pour | `theme_joy_v1` |
| **Sad** | Bg `#0F172A` · Surface `#1E293BEB` · Text `#F1F5F9` · Primary `#93C5FD` · Accent `#FBBF24` | Diagonal rain + bottom ripples + mist + gentle starlight droplet pour | `theme_sad_v1` |
| **Angry** | Bg `#160A0D` · Surface `#2B1016EB` · Text `#FEE2E2` · Primary `#FCA5A5` · Accent `#F97316` | Slow rising embers + steady rim glow (no flash) + gold/coral spark pour | `theme_angry_v1` |
| **Fear** | Bg `#0B0F1A` · Surface `#1B162CEB` · Text `#E2E8F0` · Primary `#5EEAD4` · Accent `#A78BFA` | Mist + fireflies fleeing touch (no strobe) + lantern firefly pour | `theme_fear_v1` |

*(Verify exact WCAG AA contrast ratios on every pair during Phase 3 implementation.)*

---

### 6. Phased Build Roadmap

- **Phase 1 — Foundation & File-API Spike:** Scaffold Expo 58 / RN 0.88 with Windows JDK 17 + CMake long-path plugin; SQLite (`PRAGMA foreign_keys = ON`) + migrations; Zustand store; fonts; 5 placeholder `.wav` channels; **verify `Directory.pickDirectoryAsync()` + write/prune on Android**.
- **Phase 2a — Core UI & Data (Plain Tabs + Unit Tests):** Onboarding, Tasks CRUD + date/time picker + filters, Notes + Folders, Settings basics, unit tests for date grouping & task filters. *(Parallel art track starts: Doraemon `#00FF00` part sheet + treats sprite sheet.)*
- **Phase 2b — Resolutions, Notifications & Backup (Real-Phone Verified):** Resolutions (`next_due_at`, `dismissed_until`), queued check-in modal, `3d/1d/1h` task alerts + quiet hours + exact-alarm fallback, 8-occurrence calendar-day resolution bundles, OS ledger reconciliation, weekly SAF backup + retention + export/import, unit tests, and real-phone notification testing.
- **Phase 3 — Theme Engine & Default Pink:** Contrast-verified palette tokens, 5 pink shades, unified Skia engine (ambient 60 cap + root confetti pour 150 cap + Reduce Motion + background pause), debounced theme rescheduling.
- **Phase 4 — Remaining 4 Mood Themes:** Joy, Sad, Angry, Fear + Home Mood Pill + real-phone GPU check.
- **Phase 5 — Companion Arc Navbar:** Custom `<Tabs tabBar>` with keyboard hide, back-button close, bottom padding, and accessibility labels.
- **Phase 6 — Doraemon Rive Rig & Celebrations:** Rig Doraemon (`CompanionVM` with 1-frame reset for one-shots), wire Jump-Smile-Thumbs-Up + root Skia confetti pour to task completion & resolution `"Yes"`.
- **Phase 7 — Teddy & Hello Kitty:** Rig & integrate Teddy and Hello Kitty using the same `CompanionVM` contract + character selector in Settings.

---