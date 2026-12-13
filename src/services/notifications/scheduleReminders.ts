import log from '@/utils/logger';
import {
  getArea,
  getCachedTimes,
  setCachedTimes,
  isRemindersPaused,
  getAllPrayerSettings,
  getDisabledPrayers,
} from '@/stores';
import {
  alarmsAvailable,
  cancelAlarms as cancelPrayerAlarms,
  getScheduledAlarms,
  scheduleAlarm,
} from '@/services/alarms/alarm';
import { fetchTimes, areaToSlug } from '@/services/prayerTimes';
import { PRAYER_LABELS, toDisplayNames } from '@/utils/prayerNames';
import { mapDays, type MonthTimes } from '@/utils/monthTimes';
import {
  EMPTY_PLAN,
  REMINDER_DAYS,
  REMINDER_TYPE,
  anyReminderWanted,
  buildReminders,
  planSync,
  reminderChoices,
  upcomingDays,
  type Reminder,
  type ReminderPlan,
  type ScheduledReminder,
} from '@/utils/reminderPlan';
import { createSerialRunner } from '@/utils/serialRunner';
import {
  schedulePushNotification,
  clearScheduledNotifications,
  getScheduledNotifications,
  notificationPermissionGranted,
} from './notification';

// Load a date's month for an area: from the cache, else fetched and cached.
async function loadMonth(date: Date, area: string): Promise<MonthTimes | null> {
  const cached = getCachedTimes(date, area);
  if (cached) return cached;

  try {
    const data = await fetchTimes(areaToSlug(area), date);
    const mapped = mapDays(data, toDisplayNames);

    if (Object.keys(mapped).length > 0) {
      setCachedTimes(date, area, mapped);
      return mapped;
    }
  } catch (error) {
    log.error('scheduleReminders: error fetching times', {
      type: 'sync-reminders',
      error: String(error),
    });
  }

  return null;
}

// Load each month the reminder window touches once, keyed by 0-based month.
async function loadMonths(days: Date[], area: string): Promise<Map<number, MonthTimes>> {
  const firstDayOfEachMonth = days.filter(
    (day, i) => i === 0 || day.getMonth() !== days[i - 1].getMonth()
  );
  const loaded = await Promise.all(firstDayOfEachMonth.map((day) => loadMonth(day, area)));

  const months = new Map<number, MonthTimes>();
  loaded.forEach((month, i) => {
    if (month) months.set(firstDayOfEachMonth[i].getMonth(), month);
  });
  return months;
}

async function getScheduledReminders(): Promise<ScheduledReminder[]> {
  const scheduled = await getScheduledNotifications();
  return scheduled
    .filter((n) => n.content.data?.type === REMINDER_TYPE)
    .map((n) => {
      const fireAt = n.content.data?.fireAt;
      return {
        id: n.identifier,
        fireAt: typeof fireAt === 'number' ? fireAt : undefined,
        body: n.content.body ?? '',
      };
    });
}

// The reminders that should be scheduled, or null when they can't be worked out and the
// scheduled ones should be left as they are. Paused, or every visible prayer Off → none, so all
// are cancelled, also without notification permission.
async function planReminders(): Promise<ReminderPlan | null> {
  if (isRemindersPaused()) return EMPTY_PLAN;

  const settings = getAllPrayerSettings();
  const choices = reminderChoices({
    settings,
    hidden: getDisabledPrayers(),
    labels: PRAYER_LABELS,
    canUseAlarms: alarmsAvailable(),
  });
  if (!anyReminderWanted(choices)) return EMPTY_PLAN;

  if (!(await notificationPermissionGranted())) {
    log.debug('scheduleReminders: notification permission not granted', {
      type: 'sync-reminders',
    });
    return null;
  }

  const area = getArea();
  if (!area) {
    log.warn('scheduleReminders: no area configured', { type: 'sync-reminders' });
    return null;
  }

  const months = await loadMonths(upcomingDays(new Date()), area);
  if (months.size === 0) {
    log.warn('scheduleReminders: could not fetch prayer times', { type: 'sync-reminders' });
    return null;
  }

  // Read the time after loading: a reminder that fired during a slow fetch is no longer
  // scheduled, so with an older time it would look missing and be scheduled again in the past.
  return buildReminders({ now: new Date(), months, settings, choices });
}

async function getScheduledPrayerAlarms(): Promise<ScheduledReminder[]> {
  const alarms = await getScheduledAlarms();
  return alarms.map(({ id, fireAt, body }) => ({ id, fireAt, body }));
}

// Schedules reminders as notifications; returns the ids of the ones scheduled.
async function scheduleNotifications(reminders: Reminder[]): Promise<(string | null)[]> {
  return await Promise.all(
    reminders.map((reminder) =>
      schedulePushNotification({
        identifier: reminder.id,
        title: reminder.title,
        body: reminder.body,
        data: {
          type: REMINDER_TYPE,
          prayer: reminder.prayer,
          fireAt: reminder.fireAt.getTime(),
        },
        date: reminder.fireAt,
        channelId: 'prayer_reminder',
      })
    )
  );
}

// Schedules reminders as alarms, each on its own so one failure (e.g. exact alarms not allowed)
// doesn't stop the rest. Failed ones stay unscheduled, with no notification instead; the next
// sync retries them. Returns the ids of the ones scheduled.
async function schedulePrayerAlarms(reminders: Reminder[]): Promise<(string | null)[]> {
  const results = await Promise.allSettled(
    reminders.map((reminder) =>
      scheduleAlarm({
        id: reminder.id,
        fireAt: reminder.fireAt,
        prayer: reminder.prayer,
        prayerTime: reminder.prayerTime,
        title: reminder.title,
        body: reminder.body,
      })
    )
  );

  const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failures.length > 0) {
    log.warn('scheduleReminders: failed to schedule alarms', {
      type: 'sync-reminders',
      reminderType: 'alarm',
      failed: failures.length,
      of: reminders.length,
      error: String(failures[0].reason),
    });
  }

  return results.map((r) => (r.status === 'fulfilled' ? r.value : null));
}

async function sync(): Promise<void> {
  const startedAt = Date.now();

  try {
    const plan = await planReminders();
    if (!plan) return;

    const [notifications, alarms] = await Promise.all([
      getScheduledReminders(),
      getScheduledPrayerAlarms(),
    ]);
    const {
      scheduleNotifications: toNotify,
      scheduleAlarms: toAlarm,
      cancelNotifications,
      cancelAlarms,
    } = planSync({ plan, notifications, alarms });

    // Schedule before cancelling, soonest first, so a run cut off partway has already covered
    // the nearest prayers and, when a prayer switches type, leaves both copies rather than neither.
    const [notificationIds, alarmIds] = await Promise.all([
      scheduleNotifications(toNotify),
      schedulePrayerAlarms(toAlarm),
    ]);
    const scheduled = [
      ...toNotify.filter((_, i) => notificationIds[i]),
      ...toAlarm.filter((_, i) => alarmIds[i]),
    ];
    for (const reminder of scheduled) {
      log.debug('scheduleReminders: scheduled reminder', {
        type: 'sync-reminders',
        reminderType: reminder.kind,
        prayer: reminder.prayer,
        time: reminder.fireAt.toLocaleString(),
      });
    }

    if (cancelNotifications.length > 0) {
      await clearScheduledNotifications(cancelNotifications);
    }
    await cancelPrayerAlarms(cancelAlarms);

    // Warn so this reaches Supabase: paused and every-prayer-Off plans have no choices, so with
    // some prayer on, none wanted is likely a fault.
    if (plan.reminders.length === 0 && anyReminderWanted(plan.choices)) {
      log.warn('scheduleReminders: 0 reminders scheduled while some prayers have reminders', {
        type: 'sync-reminders',
        choices: plan.choices,
        missingDays: plan.missingDays,
      });
    }

    log.info('scheduleReminders: sync complete', {
      type: 'sync-reminders',
      wanted: plan.reminders.length,
      scheduledNotifications: notificationIds.filter(Boolean).length,
      scheduledAlarms: alarmIds.filter(Boolean).length,
      cancelledNotifications: cancelNotifications.length,
      cancelledAlarms: cancelAlarms.length,
      days: REMINDER_DAYS - plan.missingDays.length,
      missingDays: plan.missingDays.length,
      durationMs: Date.now() - startedAt,
    });
  } catch (error) {
    log.error('scheduleReminders: sync failed', { type: 'sync-reminders', error: String(error) });
  }
}

// Make the scheduled prayer reminders match the current settings: today's remaining prayers
// plus the next 6 days for each prayer that isn't Off or hidden, none while paused, as a
// notification or an alarm by that prayer's type (its copy in the other scheduler is cancelled),
// at its effective time minus its offset. Each reminder's id is its day and
// prayer, so only missing or changed reminders are scheduled (replacing any old one) and
// unwanted ones are cancelled; a run cut off partway loses nothing. Runs one at a time, and
// calls made during a run share one rerun.
export const syncPrayerReminders = createSerialRunner(sync);
