import { ResolutionRow } from '../db/schema';
import { toLocalDateKey } from './taskFilters';

export const DAY_MS = 86_400_000;

export interface QuietHoursConfig {
  enabled: boolean;
  startHHMM: string; // e.g. '23:00'
  endHHMM: string;   // e.g. '07:00'
}

export interface TaskStage {
  stage: '3d' | '1d' | '1h';
  triggerAt: number;
  label: string;
}

export interface ResolutionBundle {
  dateKey: string;
  triggerAt: number;
  titles: string[];
}

export function parseTimeHHMM(hhmm: string): { hour: number; minute: number } {
  const [hStr, mStr] = hhmm.split(':');
  const hour = Math.max(0, Math.min(23, Number.parseInt(hStr ?? '9', 10) || 0));
  const minute = Math.max(0, Math.min(59, Number.parseInt(mStr ?? '0', 10) || 0));
  return { hour, minute };
}

function minutesOfDay(ms: number): number {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}

function adjustForQuietHours(triggerAt: number, quiet: QuietHoursConfig): number {
  if (!quiet.enabled) return triggerAt;
  const s = parseTimeHHMM(quiet.startHHMM);
  const e = parseTimeHHMM(quiet.endHHMM);
  const startMin = s.hour * 60 + s.minute;
  const endMin = e.hour * 60 + e.minute;
  const curMin = minutesOfDay(triggerAt);

  const inQuiet =
    startMin > endMin
      ? curMin >= startMin || curMin < endMin
      : curMin >= startMin && curMin < endMin;

  if (!inQuiet) return triggerAt;

  // Shift backward to 5 minutes before quiet start so the user isn't woken up
  const d = new Date(triggerAt);
  if (startMin > endMin && curMin < endMin) {
    d.setDate(d.getDate() - 1);
  }
  d.setHours(s.hour, s.minute, 0, 0);
  return d.getTime() - 5 * 60_000;
}

export function computeTaskNotificationStages(
  deadlineAt: number,
  now: number,
  quiet: QuietHoursConfig
): TaskStage[] {
  const specs: { stage: '3d' | '1d' | '1h'; offsetMs: number; label: string }[] = [
    { stage: '3d', offsetMs: 3 * DAY_MS, label: 'Due in 3 days' },
    { stage: '1d', offsetMs: DAY_MS, label: 'Due tomorrow' },
    { stage: '1h', offsetMs: 3_600_000, label: 'Due in 1 hour' },
  ];

  const out: TaskStage[] = [];
  for (const spec of specs) {
    const raw = deadlineAt - spec.offsetMs;
    const adjusted = adjustForQuietHours(raw, quiet);
    if (adjusted > now) {
      out.push({ stage: spec.stage, triggerAt: adjusted, label: spec.label });
    }
  }
  return out;
}

export function computeNextDueAt(
  now: number,
  intervalDays: number,
  reminderTimeHHMM: string
): number {
  const safeDays = Math.max(1, Math.round(intervalDays) || 7);
  const { hour, minute } = parseTimeHHMM(reminderTimeHHMM);
  const d = new Date(now + safeDays * DAY_MS);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

export function computeDismissedUntil(now: number, reminderTimeHHMM: string): number {
  const { hour, minute } = parseTimeHHMM(reminderTimeHHMM);
  const d = new Date(now + DAY_MS);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

export function isResolutionDue(res: ResolutionRow, now = Date.now()): boolean {
  if (now < res.next_due_at) return false;
  if (res.dismissed_until != null && now < res.dismissed_until) return false;
  return true;
}

export function buildResolutionDayBundles(
  resolutions: ResolutionRow[],
  intervalDays: number,
  reminderTimeHHMM: string,
  now = Date.now(),
  occurrences = 8
): ResolutionBundle[] {
  const safeDays = Math.max(1, Math.round(intervalDays) || 7);
  const { hour, minute } = parseTimeHHMM(reminderTimeHHMM);
  const byDay = new Map<string, { triggerAt: number; titles: string[] }>();

  for (const res of resolutions) {
    let cursor = res.next_due_at;
    while (cursor <= now) {
      cursor += safeDays * DAY_MS;
    }
    for (let k = 0; k < occurrences; k++) {
      const d = new Date(cursor + k * safeDays * DAY_MS);
      d.setHours(hour, minute, 0, 0);
      const ts = d.getTime();
      if (ts <= now) continue;
      const key = toLocalDateKey(ts);
      const existing = byDay.get(key);
      if (existing) {
        existing.titles.push(res.title);
        existing.triggerAt = Math.min(existing.triggerAt, ts);
      } else {
        byDay.set(key, { triggerAt: ts, titles: [res.title] });
      }
    }
  }

  return Array.from(byDay.entries())
    .map(([dateKey, v]) => ({ dateKey, triggerAt: v.triggerAt, titles: v.titles }))
    .sort((a, b) => a.triggerAt - b.triggerAt);
}
