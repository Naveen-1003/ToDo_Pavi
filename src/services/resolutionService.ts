import { getDb, makeId } from '../db/client';
import { ResolutionAnswer, ResolutionRow } from '../db/schema';
import { computeDismissedUntil, computeNextDueAt } from '../utils/reminderMath';

export async function listResolutions(): Promise<ResolutionRow[]> {
  const db = await getDb();
  return db.getAllAsync<ResolutionRow>(
    'SELECT * FROM resolutions ORDER BY next_due_at ASC, created_at DESC;'
  );
}

export async function createResolution(
  title: string,
  intervalDays: number,
  reminderTime: string
): Promise<ResolutionRow> {
  const db = await getDb();
  const now = Date.now();
  const row: ResolutionRow = {
    id: makeId('res'),
    title: title.trim(),
    created_at: now,
    updated_at: now,
    next_due_at: computeNextDueAt(now, intervalDays, reminderTime),
    dismissed_until: null,
    last_answered_at: null,
    last_answer: null,
  };
  await db.runAsync(
    `INSERT INTO resolutions (id, title, created_at, updated_at, next_due_at, dismissed_until, last_answered_at, last_answer)
     VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL);`,
    row.id,
    row.title,
    row.created_at,
    row.updated_at,
    row.next_due_at
  );
  return row;
}

export async function deleteResolution(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM resolutions WHERE id = ?;', id);
}

export async function answerResolution(
  id: string,
  answer: ResolutionAnswer,
  intervalDays: number,
  reminderTime: string
): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  const nextDueAt = computeNextDueAt(now, intervalDays, reminderTime);
  await db.runAsync(
    `UPDATE resolutions
     SET next_due_at = ?, dismissed_until = NULL, last_answered_at = ?, last_answer = ?, updated_at = ?
     WHERE id = ?;`,
    nextDueAt,
    now,
    answer,
    now,
    id
  );
  await db.runAsync(
    'INSERT INTO resolution_checkins (id, resolution_id, answered_at, answer) VALUES (?, ?, ?, ?);',
    makeId('chk'),
    id,
    now,
    answer
  );
}

export async function dismissResolution(id: string, reminderTime: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  const until = computeDismissedUntil(now, reminderTime);
  await db.runAsync(
    'UPDATE resolutions SET dismissed_until = ?, updated_at = ? WHERE id = ?;',
    until,
    now,
    id
  );
}
