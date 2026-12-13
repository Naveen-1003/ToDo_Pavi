import { getDb, makeId } from '../db/client';
import { NoteFolderRow, NoteRow, TaskRow } from '../db/schema';

export async function listTasks(): Promise<TaskRow[]> {
  const db = await getDb();
  return db.getAllAsync<TaskRow>(
    'SELECT * FROM tasks ORDER BY is_completed ASC, COALESCE(deadline_at, 9999999999999) ASC, created_at DESC;'
  );
}

export async function createTask(input: {
  title: string;
  notes?: string;
  deadlineAt: number;
}): Promise<TaskRow> {
  const db = await getDb();
  const now = Date.now();
  const row: TaskRow = {
    id: makeId('task'),
    title: input.title.trim(),
    notes: (input.notes ?? '').trim(),
    deadline_at: input.deadlineAt,
    is_completed: 0,
    completed_at: null,
    created_at: now,
    updated_at: now,
  };
  await db.runAsync(
    `INSERT INTO tasks (id, title, notes, deadline_at, is_completed, completed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, NULL, ?, ?);`,
    row.id,
    row.title,
    row.notes,
    row.deadline_at,
    row.created_at,
    row.updated_at
  );
  return row;
}

export async function toggleTaskComplete(id: string, nextDone: boolean): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    'UPDATE tasks SET is_completed = ?, completed_at = ?, updated_at = ? WHERE id = ?;',
    nextDone ? 1 : 0,
    nextDone ? now : null,
    now,
    id
  );
}

export async function updateTask(
  id: string,
  patch: { title: string; notes: string; deadlineAt: number }
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE tasks SET title = ?, notes = ?, deadline_at = ?, updated_at = ? WHERE id = ?;',
    patch.title.trim(),
    patch.notes.trim(),
    patch.deadlineAt,
    Date.now(),
    id
  );
}

export async function deleteTask(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM tasks WHERE id = ?;', id);
}

export async function listNoteFolders(): Promise<NoteFolderRow[]> {
  const db = await getDb();
  return db.getAllAsync<NoteFolderRow>('SELECT * FROM note_folders ORDER BY name COLLATE NOCASE ASC;');
}

export async function createNoteFolder(name: string): Promise<NoteFolderRow> {
  const db = await getDb();
  const now = Date.now();
  const row: NoteFolderRow = {
    id: makeId('fld'),
    name: name.trim(),
    color_tag: null,
    created_at: now,
    updated_at: now,
  };
  await db.runAsync(
    'INSERT INTO note_folders (id, name, color_tag, created_at, updated_at) VALUES (?, ?, NULL, ?, ?);',
    row.id,
    row.name,
    row.created_at,
    row.updated_at
  );
  return row;
}

export async function renameNoteFolder(id: string, name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE note_folders SET name = ?, updated_at = ? WHERE id = ?;',
    name.trim(),
    Date.now(),
    id
  );
}

export async function deleteNoteFolder(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM note_folders WHERE id = ?;', id);
}

export async function listNotes(): Promise<NoteRow[]> {
  const db = await getDb();
  return db.getAllAsync<NoteRow>('SELECT * FROM notes ORDER BY updated_at DESC;');
}

export async function createNote(input: {
  title: string;
  body: string;
  folderId: string | null;
}): Promise<NoteRow> {
  const db = await getDb();
  const now = Date.now();
  const row: NoteRow = {
    id: makeId('note'),
    folder_id: input.folderId,
    title: input.title.trim(),
    body: input.body.trim(),
    created_at: now,
    updated_at: now,
  };
  await db.runAsync(
    'INSERT INTO notes (id, folder_id, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?);',
    row.id,
    row.folder_id,
    row.title,
    row.body,
    row.created_at,
    row.updated_at
  );
  return row;
}

export async function updateNote(
  id: string,
  patch: { title: string; body: string; folderId: string | null }
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE notes SET title = ?, body = ?, folder_id = ?, updated_at = ? WHERE id = ?;',
    patch.title.trim(),
    patch.body.trim(),
    patch.folderId,
    Date.now(),
    id
  );
}

export async function deleteNote(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM notes WHERE id = ?;', id);
}
