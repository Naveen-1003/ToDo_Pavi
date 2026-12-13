import { TaskRow } from '../db/schema';

export type TaskFilter = 'all' | 'today' | 'overdue' | 'upcoming' | 'completed';

export function toLocalDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function startOfLocalDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function endOfLocalDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function filterTasks(
  tasks: TaskRow[],
  filter: TaskFilter,
  searchQuery = '',
  now = Date.now()
): TaskRow[] {
  const q = searchQuery.trim().toLowerCase();
  const dayStart = startOfLocalDay(now);
  const dayEnd = endOfLocalDay(now);

  return tasks.filter((t) => {
    if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) {
      return false;
    }
    const done = t.is_completed === 1;
    if (filter === 'completed') return done;
    if (filter === 'all') return true;
    if (done) return false;
    if (t.deadline_at == null) return filter === 'upcoming';
    if (filter === 'overdue') return t.deadline_at < now;
    if (filter === 'today') return t.deadline_at >= dayStart && t.deadline_at <= dayEnd;
    if (filter === 'upcoming') return t.deadline_at > dayEnd;
    return true;
  });
}

export function groupTasksByDateKey(tasks: TaskRow[]): Record<string, TaskRow[]> {
  const grouped: Record<string, TaskRow[]> = {};
  for (const t of tasks) {
    if (t.deadline_at == null) continue;
    const key = toLocalDateKey(t.deadline_at);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(t);
  }
  return grouped;
}

export interface CalendarCell {
  dateKey: string | null;
  dayNumber: number | null;
}

export function getMonthGrid(year: number, monthZeroIndexed: number): CalendarCell[] {
  const firstDay = new Date(year, monthZeroIndexed, 1);
  const leadingBlanks = firstDay.getDay();
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  const cells: CalendarCell[] = [];

  for (let i = 0; i < leadingBlanks; i++) {
    cells.push({ dateKey: null, dayNumber: null });
  }
  const mm = String(monthZeroIndexed + 1).padStart(2, '0');
  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    cells.push({ dateKey: `${year}-${mm}-${dd}`, dayNumber: d });
  }
  return cells;
}
