import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getDb } from '../db/client';
import { ResolutionRow, ScheduledNotificationRow, TaskRow, ThemeId } from '../db/schema';
import { getChannelIdForTheme } from './channels';
import {
  buildResolutionDayBundles,
  computeTaskNotificationStages,
  QuietHoursConfig,
} from '../utils/reminderMath';
import { listTasks } from '../services/dataService';
import { listResolutions } from '../services/resolutionService';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function getQuietConfig(settings: Record<string, string>): QuietHoursConfig {
  return {
    enabled: settings.quiet_hours_enabled === '1',
    startHHMM: settings.quiet_start || '23:00',
    endHHMM: settings.quiet_end || '07:00',
  };
}

async function safeSchedule(params: {
  title: string;
  body: string;
  triggerAt: number;
  channelId: string;
}): Promise<string | null> {
  try {
    const perms = await Notifications.getPermissionsAsync();
    if (perms.status !== 'granted') return null;
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(params.triggerAt),
        ...(Platform.OS === 'android' ? { channelId: params.channelId } : {}),
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function cancelEntityNotifications(
  entityType: 'task' | 'resolution_day',
  entityId?: string
): Promise<void> {
  const db = await getDb();
  const rows = entityId
    ? await db.getAllAsync<ScheduledNotificationRow>(
        'SELECT * FROM scheduled_notifications WHERE entity_type = ? AND entity_id = ?;',
        entityType,
        entityId
      )
    : await db.getAllAsync<ScheduledNotificationRow>(
        'SELECT * FROM scheduled_notifications WHERE entity_type = ?;',
        entityType
      );

  for (const r of rows) {
    await Notifications.cancelScheduledNotificationAsync(r.id).catch(() => {});
  }
  if (entityId) {
    await db.runAsync(
      'DELETE FROM scheduled_notifications WHERE entity_type = ? AND entity_id = ?;',
      entityType,
      entityId
    );
  } else {
    await db.runAsync('DELETE FROM scheduled_notifications WHERE entity_type = ?;', entityType);
  }
}

export async function scheduleTaskAlerts(
  task: TaskRow,
  settings: Record<string, string>
): Promise<void> {
  await cancelEntityNotifications('task', task.id);
  if (task.is_completed === 1 || task.deadline_at == null) return;

  const db = await getDb();
  const theme = (settings.active_theme as ThemeId) || 'pink';
  const channelId = getChannelIdForTheme(theme);
  const stages = computeTaskNotificationStages(
    task.deadline_at,
    Date.now(),
    getQuietConfig(settings)
  );

  for (const s of stages) {
    const id = await safeSchedule({
      title: `Task Reminder: ${task.title}`,
      body: s.label,
      triggerAt: s.triggerAt,
      channelId,
    });
    if (id) {
      await db.runAsync(
        `INSERT INTO scheduled_notifications (id, entity_type, entity_id, stage, trigger_at, channel_id)
         VALUES (?, 'task', ?, ?, ?, ?);`,
        id,
        task.id,
        s.stage,
        s.triggerAt,
        channelId
      );
    }
  }
}

export async function rebuildResolutionBundles(
  resolutions: ResolutionRow[],
  settings: Record<string, string>
): Promise<void> {
  await cancelEntityNotifications('resolution_day');
  if (resolutions.length === 0) return;

  const db = await getDb();
  const theme = (settings.active_theme as ThemeId) || 'pink';
  const channelId = getChannelIdForTheme(theme);
  const intervalDays = Number.parseInt(settings.resolution_interval_days || '7', 10) || 7;
  const reminderTime = settings.resolution_reminder_time || '09:00';
  const bundles = buildResolutionDayBundles(resolutions, intervalDays, reminderTime, Date.now(), 8);

  for (const b of bundles) {
    const body =
      b.titles.length === 1
        ? `Are you following: ${b.titles[0]}?`
        : `${b.titles.length} resolutions to check in`;
    const id = await safeSchedule({
      title: 'Resolution Check-In',
      body,
      triggerAt: b.triggerAt,
      channelId,
    });
    if (id) {
      await db.runAsync(
        `INSERT INTO scheduled_notifications (id, entity_type, entity_id, stage, trigger_at, channel_id)
         VALUES (?, 'resolution_day', ?, 'bundle', ?, ?);`,
        id,
        b.dateKey,
        b.triggerAt,
        channelId
      );
    }
  }
}

export async function rescheduleAllNotifications(
  settings: Record<string, string>
): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  const db = await getDb();
  await db.runAsync('DELETE FROM scheduled_notifications;');

  const [tasks, resolutions] = await Promise.all([listTasks(), listResolutions()]);
  for (const t of tasks) {
    if (t.is_completed === 0 && t.deadline_at != null) {
      await scheduleTaskAlerts(t, settings);
    }
  }
  await rebuildResolutionBundles(resolutions, settings);
}

export async function reconcileNotificationLedger(
  settings: Record<string, string>
): Promise<void> {
  try {
    const db = await getDb();
    const ledger = await db.getAllAsync<ScheduledNotificationRow>(
      'SELECT * FROM scheduled_notifications WHERE trigger_at > ?;',
      Date.now()
    );
    const osScheduled = await Notifications.getAllScheduledNotificationsAsync();
    const osIds = new Set(osScheduled.map((n) => n.identifier));
    const missing = ledger.some((row) => !osIds.has(row.id));
    if (missing) {
      await rescheduleAllNotifications(settings);
    }
  } catch {
    // Ignore on unsupported environments
  }
}
