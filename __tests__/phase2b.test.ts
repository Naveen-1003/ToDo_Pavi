/// <reference types="jest" />
import {
  buildResolutionDayBundles,
  computeDismissedUntil,
  computeNextDueAt,
  computeTaskNotificationStages,
  DAY_MS,
  isResolutionDue,
} from '../src/utils/reminderMath';
import { parseBackupSnapshot } from '../src/services/backupService';
import { ResolutionRow } from '../src/db/schema';

describe('Phase 2b reminder math and backup parsing', () => {
  const quiet = { enabled: true, startHHMM: '23:00', endHHMM: '07:00' };

  it('computes 3d, 1d, 1h task stages, skipping past stages and shifting quiet hours', () => {
    // Deadline: Dec 20 2026 02:00 AM -> 1h before is 01:00 AM (quiet!) -> shifted to Dec 19 22:55
    const now = new Date(2026, 11, 13, 12, 0, 0).getTime();
    const deadline = new Date(2026, 11, 20, 2, 0, 0).getTime();
    const stages = computeTaskNotificationStages(deadline, now, quiet);

    expect(stages).toHaveLength(3);
    const oneHour = stages.find((s) => s.stage === '1h')!;
    const shifted = new Date(oneHour.triggerAt);
    expect(shifted.getDate()).toBe(19);
    expect(shifted.getHours()).toBe(22);
    expect(shifted.getMinutes()).toBe(55);
  });

  it('skips stages already in the past', () => {
    const now = new Date(2026, 11, 13, 12, 0, 0).getTime();
    const deadline = now + 2 * 3_600_000; // 2 hours ahead -> only 1h fits
    const stages = computeTaskNotificationStages(deadline, now, { ...quiet, enabled: false });
    expect(stages.map((s) => s.stage)).toEqual(['1h']);
  });

  it('advances next_due_at from now + intervalDays at reminder time (no past drift)', () => {
    const now = new Date(2026, 11, 13, 18, 30, 0).getTime();
    const nextDue = computeNextDueAt(now, 7, '09:00');
    const d = new Date(nextDue);
    expect(d.getDate()).toBe(20);
    expect(d.getHours()).toBe(9);
    expect(d.getMinutes()).toBe(0);
    expect(nextDue).toBeGreaterThan(now);
  });

  it('handles dismissed_until without hiding permanently', () => {
    const now = new Date(2026, 11, 13, 10, 0, 0).getTime();
    const snooze = computeDismissedUntil(now, '09:00');
    const res: ResolutionRow = {
      id: 'r1',
      title: 'No ice cream',
      created_at: now - 10 * DAY_MS,
      updated_at: now,
      next_due_at: now - 3600_000,
      dismissed_until: snooze,
      last_answered_at: null,
      last_answer: null,
    };
    expect(isResolutionDue(res, now)).toBe(false);
    expect(isResolutionDue(res, snooze + 1000)).toBe(true);
  });

  it('bundles multiple same-day resolutions across 8 rolling occurrences', () => {
    const now = new Date(2026, 11, 13, 8, 0, 0).getTime();
    const sameDay = new Date(2026, 11, 20, 9, 0, 0).getTime();
    const resolutions: ResolutionRow[] = [
      {
        id: 'r1',
        title: 'No ice cream',
        created_at: now,
        updated_at: now,
        next_due_at: sameDay,
        dismissed_until: null,
        last_answered_at: null,
        last_answer: null,
      },
      {
        id: 'r2',
        title: 'Walk 20 min',
        created_at: now,
        updated_at: now,
        next_due_at: sameDay,
        dismissed_until: null,
        last_answered_at: null,
        last_answer: null,
      },
    ];
    const bundles = buildResolutionDayBundles(resolutions, 7, '09:00', now, 8);
    expect(bundles).toHaveLength(8);
    expect(bundles[0].titles).toEqual(['No ice cream', 'Walk 20 min']);
  });

  it('whitelists portable settings and validates backup schema_version', () => {
    const raw = JSON.stringify({
      schema_version: 1,
      exported_at: 12345,
      settings: {
        user_name: 'Naveen',
        active_theme: 'pink',
        backup_dir_uri: 'content://secret',
        onboarding_done: '1',
      },
      tasks: [],
      resolutions: [],
      resolution_checkins: [],
      note_folders: [],
      notes: [],
    });
    const parsed = parseBackupSnapshot(raw);
    expect(parsed.settings.user_name).toBe('Naveen');
    expect(parsed.settings.backup_dir_uri).toBeUndefined();
    expect(parsed.settings.onboarding_done).toBeUndefined();
    expect(() => parseBackupSnapshot('{"schema_version":99}')).toThrow();
  });
});
