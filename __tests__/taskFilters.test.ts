/// <reference types="jest" />
import { filterTasks, getMonthGrid, groupTasksByDateKey, toLocalDateKey } from '../src/utils/taskFilters';
import { TaskRow } from '../src/db/schema';

const makeTask = (id: string, title: string, deadlineAt: number | null, isCompleted = 0): TaskRow => ({
  id,
  title,
  notes: '',
  deadline_at: deadlineAt,
  is_completed: isCompleted,
  completed_at: isCompleted ? deadlineAt : null,
  created_at: 1000,
  updated_at: 1000,
});

describe('Phase 2a task filters and calendar grouping', () => {
  const now = new Date(2026, 11, 13, 14, 0, 0).getTime(); // Dec 13, 2026 14:00
  const overdue = new Date(2026, 11, 13, 10, 0, 0).getTime();
  const laterToday = new Date(2026, 11, 13, 19, 0, 0).getTime();
  const tomorrow = new Date(2026, 11, 14, 9, 0, 0).getTime();

  const sample: TaskRow[] = [
    makeTask('1', 'Overdue milk', overdue, 0),
    makeTask('2', 'Call dentist', laterToday, 0),
    makeTask('3', 'Pack bag', tomorrow, 0),
    makeTask('4', 'Done report', overdue, 1),
  ];

  it('filters today, overdue, upcoming, and completed accurately', () => {
    expect(filterTasks(sample, 'overdue', '', now).map((t) => t.id)).toEqual(['1']);
    expect(filterTasks(sample, 'today', '', now).map((t) => t.id)).toEqual(['1', '2']);
    expect(filterTasks(sample, 'upcoming', '', now).map((t) => t.id)).toEqual(['3']);
    expect(filterTasks(sample, 'completed', '', now).map((t) => t.id)).toEqual(['4']);
    expect(filterTasks(sample, 'all', 'dentist', now).map((t) => t.id)).toEqual(['2']);
  });

  it('groups tasks by local calendar date key', () => {
    const grouped = groupTasksByDateKey(sample);
    expect(grouped[toLocalDateKey(now)]).toHaveLength(3);
    expect(grouped[toLocalDateKey(tomorrow)]).toHaveLength(1);
  });

  it('builds month grid with accurate leading blanks and day count', () => {
    // Dec 2026 starts on Tuesday (index 2) and has 31 days -> 33 cells
    const grid = getMonthGrid(2026, 11);
    expect(grid).toHaveLength(33);
    expect(grid[0].dayNumber).toBeNull();
    expect(grid[2].dateKey).toBe('2026-12-01');
    expect(grid[32].dateKey).toBe('2026-12-31');
  });
});
