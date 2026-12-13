import { Directory, File, Paths } from 'expo-file-system';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as Sharing from 'expo-sharing';
import { getDb } from '../db/client';
import {
  NoteFolderRow,
  NoteRow,
  PORTABLE_SETTING_KEYS,
  ResolutionCheckinRow,
  ResolutionRow,
  TaskRow,
} from '../db/schema';
import { DAY_MS } from '../utils/reminderMath';

export const BACKUP_SCHEMA_VERSION = 1;
export const WEEKLY_BACKUP_TASK = 'POCKETMOOD_WEEKLY_BACKUP';
const MAX_WEEKLY_BACKUPS = 5;

export interface BackupSnapshot {
  schema_version: number;
  exported_at: number;
  settings: Record<string, string>;
  tasks: TaskRow[];
  resolutions: ResolutionRow[];
  resolution_checkins: ResolutionCheckinRow[];
  note_folders: NoteFolderRow[];
  notes: NoteRow[];
}

export async function buildBackupSnapshot(): Promise<BackupSnapshot> {
  const db = await getDb();
  const [rawSettings, tasks, resolutions, checkins, noteFolders, notes] = await Promise.all([
    db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM app_settings;'),
    db.getAllAsync<TaskRow>('SELECT * FROM tasks;'),
    db.getAllAsync<ResolutionRow>('SELECT * FROM resolutions;'),
    db.getAllAsync<ResolutionCheckinRow>('SELECT * FROM resolution_checkins;'),
    db.getAllAsync<NoteFolderRow>('SELECT * FROM note_folders;'),
    db.getAllAsync<NoteRow>('SELECT * FROM notes;'),
  ]);

  const portableSet = new Set<string>(PORTABLE_SETTING_KEYS);
  const settings: Record<string, string> = {};
  for (const row of rawSettings) {
    if (portableSet.has(row.key)) {
      settings[row.key] = row.value;
    }
  }

  return {
    schema_version: BACKUP_SCHEMA_VERSION,
    exported_at: Date.now(),
    settings,
    tasks,
    resolutions,
    resolution_checkins: checkins,
    note_folders: noteFolders,
    notes,
  };
}

export function parseBackupSnapshot(rawJson: string): BackupSnapshot {
  const parsed = JSON.parse(rawJson) as Partial<BackupSnapshot>;
  if (!parsed || typeof parsed !== 'object' || parsed.schema_version !== BACKUP_SCHEMA_VERSION) {
    throw new Error(`Unsupported backup schema version: ${String(parsed?.schema_version)}`);
  }
  const portableSet = new Set<string>(PORTABLE_SETTING_KEYS);
  const cleanSettings: Record<string, string> = {};
  if (parsed.settings && typeof parsed.settings === 'object') {
    for (const [k, v] of Object.entries(parsed.settings)) {
      if (portableSet.has(k) && typeof v === 'string') {
        cleanSettings[k] = v;
      }
    }
  }
  return {
    schema_version: BACKUP_SCHEMA_VERSION,
    exported_at: Number(parsed.exported_at) || Date.now(),
    settings: cleanSettings,
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    resolutions: Array.isArray(parsed.resolutions) ? parsed.resolutions : [],
    resolution_checkins: Array.isArray(parsed.resolution_checkins) ? parsed.resolution_checkins : [],
    note_folders: Array.isArray(parsed.note_folders) ? parsed.note_folders : [],
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
  };
}

export async function importBackupSnapshot(
  rawJson: string,
  mode: 'merge' | 'replace'
): Promise<void> {
  const snap = parseBackupSnapshot(rawJson);
  const db = await getDb();

  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      await db.execAsync(`
        DELETE FROM resolution_checkins;
        DELETE FROM resolutions;
        DELETE FROM tasks;
        DELETE FROM notes;
        DELETE FROM note_folders;
      `);
    }

    for (const [k, v] of Object.entries(snap.settings)) {
      if (mode === 'replace') {
        await db.runAsync(
          'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
          k,
          v
        );
      } else {
        await db.runAsync(
          'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?);',
          k,
          v
        );
      }
    }

    for (const f of snap.note_folders) {
      await db.runAsync(
        'INSERT OR IGNORE INTO note_folders (id, name, color_tag, created_at, updated_at) VALUES (?, ?, ?, ?, ?);',
        f.id,
        f.name,
        f.color_tag ?? null,
        f.created_at,
        f.updated_at
      );
    }

    for (const n of snap.notes) {
      await db.runAsync(
        'INSERT OR IGNORE INTO notes (id, folder_id, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?);',
        n.id,
        n.folder_id ?? null,
        n.title,
        n.body ?? '',
        n.created_at,
        n.updated_at
      );
    }

    for (const t of snap.tasks) {
      await db.runAsync(
        `INSERT OR IGNORE INTO tasks (id, title, notes, deadline_at, is_completed, completed_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        t.id,
        t.title,
        t.notes ?? '',
        t.deadline_at ?? null,
        t.is_completed ? 1 : 0,
        t.completed_at ?? null,
        t.created_at,
        t.updated_at
      );
    }

    for (const r of snap.resolutions) {
      await db.runAsync(
        `INSERT OR IGNORE INTO resolutions (id, title, created_at, updated_at, next_due_at, dismissed_until, last_answered_at, last_answer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        r.id,
        r.title,
        r.created_at,
        r.updated_at ?? r.created_at,
        r.next_due_at,
        r.dismissed_until ?? null,
        r.last_answered_at ?? null,
        r.last_answer ?? null
      );
    }

    for (const c of snap.resolution_checkins) {
      await db.runAsync(
        'INSERT OR IGNORE INTO resolution_checkins (id, resolution_id, answered_at, answer) VALUES (?, ?, ?, ?);',
        c.id,
        c.resolution_id,
        c.answered_at,
        c.answer
      );
    }
  });
}

function makeBackupFilename(now = Date.now()): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `pocketmood-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
}

export async function runSafBackup(dirUri: string): Promise<string> {
  if (!dirUri) throw new Error('No backup folder configured');
  const snap = await buildBackupSnapshot();
  const dir = new Directory(dirUri);
  const fileName = makeBackupFilename(snap.exported_at);
  const file = dir.createFile(fileName, 'application/json');
  file.write(JSON.stringify(snap, null, 2));

  // Prune older backups keeping newest MAX_WEEKLY_BACKUPS
  const existing = dir
    .list()
    .filter((e): e is File => e instanceof File && e.name.startsWith('pocketmood-backup-') && e.name.endsWith('.json'))
    .sort((a, b) => b.name.localeCompare(a.name));

  for (let i = MAX_WEEKLY_BACKUPS; i < existing.length; i++) {
    try {
      existing[i].delete();
    } catch {
      // Non-fatal cleanup
    }
  }

  const db = await getDb();
  const nowStr = String(snap.exported_at);
  await db.runAsync(
    "INSERT INTO app_settings (key, value) VALUES ('last_backup_at', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;",
    nowStr
  );
  return fileName;
}

export async function exportBackupViaShare(): Promise<void> {
  const snap = await buildBackupSnapshot();
  const tempFile = new File(Paths.cache, makeBackupFilename(snap.exported_at));
  if (tempFile.exists) {
    tempFile.delete();
  }
  tempFile.create();
  tempFile.write(JSON.stringify(snap, null, 2));
  await Sharing.shareAsync(tempFile.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Export PocketMood Backup',
  });
}

export async function checkForegroundBackupOverdue(): Promise<{ ran: boolean; error?: string }> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM app_settings WHERE key IN ('backup_dir_uri', 'last_backup_at');"
  );
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  if (!map.backup_dir_uri) return { ran: false };
  const last = Number(map.last_backup_at || '0');
  if (Date.now() - last < 7 * DAY_MS) return { ran: false };

  try {
    await runSafBackup(map.backup_dir_uri);
    return { ran: true };
  } catch (err) {
    return { ran: false, error: err instanceof Error ? err.message : String(err) };
  }
}

TaskManager.defineTask(WEEKLY_BACKUP_TASK, async () => {
  try {
    const res = await checkForegroundBackupOverdue();
    return res.error
      ? BackgroundTask.BackgroundTaskResult.Failed
      : BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerWeeklyBackupTask(): Promise<void> {
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(WEEKLY_BACKUP_TASK);
    if (!registered) {
      await BackgroundTask.registerTaskAsync(WEEKLY_BACKUP_TASK, {
        minimumInterval: 60 * 24 * 7,
      });
    }
  } catch {
    // Graceful skip if background tasks unavailable in current environment
  }
}
