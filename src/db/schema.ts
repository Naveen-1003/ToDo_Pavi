export type ThemeId = 'pink' | 'joy' | 'sad' | 'angry' | 'fear';
export type CharacterId = 'doraemon' | 'teddy' | 'hello_kitty';
export type ResolutionAnswer = 'yes' | 'no';

export interface TaskRow {
  id: string;
  title: string;
  notes: string;
  deadline_at: number | null;
  is_completed: number;
  completed_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface ResolutionRow {
  id: string;
  title: string;
  created_at: number;
  updated_at: number;
  next_due_at: number;
  dismissed_until: number | null;
  last_answered_at: number | null;
  last_answer: ResolutionAnswer | null;
}

export interface ResolutionCheckinRow {
  id: string;
  resolution_id: string;
  answered_at: number;
  answer: ResolutionAnswer;
}

export interface NoteFolderRow {
  id: string;
  name: string;
  color_tag: string | null;
  created_at: number;
  updated_at: number;
}

export interface NoteRow {
  id: string;
  folder_id: string | null;
  title: string;
  body: string;
  created_at: number;
  updated_at: number;
}

export interface ScheduledNotificationRow {
  id: string;
  entity_type: 'task' | 'resolution_day';
  entity_id: string;
  stage: '3d' | '1d' | '1h' | 'bundle';
  trigger_at: number;
  channel_id: string;
}

export const PORTABLE_SETTING_KEYS = [
  'user_name',
  'active_theme',
  'resolution_interval_days',
  'resolution_reminder_time',
  'quiet_hours_enabled',
  'quiet_start',
  'quiet_end',
  'reduce_motion',
  'active_character',
] as const;

export const DEFAULT_SETTINGS: Record<string, string> = {
  user_name: '',
  onboarding_done: '0',
  active_theme: 'pink',
  resolution_interval_days: '7',
  resolution_reminder_time: '09:00',
  quiet_hours_enabled: '1',
  quiet_start: '23:00',
  quiet_end: '07:00',
  reduce_motion: '0',
  active_character: 'doraemon',
  backup_dir_uri: '',
  last_backup_at: '',
};

export const SCHEMA_V1_SQL = `
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  deadline_at INTEGER,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(deadline_at, is_completed);

CREATE TABLE IF NOT EXISTS resolutions (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  next_due_at INTEGER NOT NULL,
  dismissed_until INTEGER,
  last_answered_at INTEGER,
  last_answer TEXT
);

CREATE TABLE IF NOT EXISTS resolution_checkins (
  id TEXT PRIMARY KEY NOT NULL,
  resolution_id TEXT NOT NULL REFERENCES resolutions(id) ON DELETE CASCADE,
  answered_at INTEGER NOT NULL,
  answer TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS note_folders (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  color_tag TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY NOT NULL,
  folder_id TEXT REFERENCES note_folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notes_folder ON notes(folder_id);

CREATE TABLE IF NOT EXISTS scheduled_notifications (
  id TEXT PRIMARY KEY NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  trigger_at INTEGER NOT NULL,
  channel_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sched_entity ON scheduled_notifications(entity_type, entity_id);
`;
