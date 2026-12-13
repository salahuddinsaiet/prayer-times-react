import type { ReminderType } from '@/stores';
import { addDays } from './date';
import { applyFixedTimes } from './fixedTimes';
import { dayKey, getTimesForDay, type MonthTimes } from './monthTimes';
import { fixedTimesOf, settingsFor, type PrayerSettingsMap } from './prayerSettings';

/** Days covered by each scheduling run: today plus the next 6. */
export const REMINDER_DAYS = 7;

/** `data.type` of every prayer reminder notification. */
export const REMINDER_TYPE = 'prayer_reminder';

/** How a prayer's reminder is actually delivered on this device, or `off` for none. */
export type ReminderChoice = ReminderType | 'off';

/** A prayer reminder that should be scheduled. */
export type Reminder = {
  /**
   * Notification or alarm id, `prayer_reminder:YYYY-MM-DD:<prayer>`, so scheduling it again
   * replaces it. Both types use the same id; they live in separate schedulers.
   */
  id: string;
  /** Scheduler the reminder goes to. */
  kind: ReminderType;
  /** Prayer display name. */
  prayer: string;
  /** Effective prayer time text (fixed or published), e.g. "05:12"; shown by the alarm. */
  prayerTime: string;
  /** When the reminder fires: the prayer time minus the prayer's offset. */
  fireAt: Date;
  /** Notification title. */
  title: string;
  /** Notification body. */
  body: string;
};

/** A prayer reminder already scheduled on the device. */
export type ScheduledReminder = {
  /** Notification id. */
  id: string;
  /** Fire time in ms from `data.fireAt`; missing on reminders from older app versions. */
  fireAt?: number;
  /** Notification body. */
  body: string;
};

/** The reminders a run wants, and the days it had no prayer times for. */
export type ReminderPlan = {
  /** Wanted reminders, soonest first. */
  reminders: Reminder[];
  /** `YYYY-MM-DD` days in the window whose month couldn't be loaded. */
  missingDays: string[];
  /**
   * Each prayer's current choice. On missing days a scheduled reminder is kept only in its
   * prayer's current scheduler; a prayer missing here counts as `off`.
   */
  choices: Record<string, ReminderChoice>;
};

/** A plan that cancels every scheduled reminder. */
export const EMPTY_PLAN: ReminderPlan = { reminders: [], missingDays: [], choices: {} };

/** Local `YYYY-MM-DD` for a date. */
function isoDay(date: Date): string {
  return `${date.getFullYear()}-${dayKey(date)}`;
}

/** The day and prayer in a reminder id, or undefined for ids not made by `reminderId`. */
function parseReminderId(id: string): { day: string; prayer: string } | undefined {
  const [type, day, prayer] = id.split(':');
  return type === REMINDER_TYPE && day && prayer ? { day, prayer } : undefined;
}

function reminderId(day: Date, prayer: string): string {
  return `${REMINDER_TYPE}:${isoDay(day)}:${prayer}`;
}

/** Midnight of today and the following days in the reminder window. */
export function upcomingDays(now: Date): Date[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Array.from({ length: REMINDER_DAYS }, (_, i) => addDays(today, i));
}

type ReminderChoicesOptions = {
  /** Saved per-prayer settings. */
  settings: PrayerSettingsMap;
  /** Display names of prayers the user hid; they get no reminder. */
  hidden: string[];
  /** Every prayer's display name. */
  labels: readonly string[];
  /** Whether this build has the alarm module; a saved Alarm counts as Notification without it. */
  canUseAlarms: boolean;
};

/** Each prayer's effective reminder choice. */
export function reminderChoices({
  settings,
  hidden,
  labels,
  canUseAlarms,
}: ReminderChoicesOptions): Record<string, ReminderChoice> {
  const result: Record<string, ReminderChoice> = {};
  for (const label of labels) {
    const { type } = settingsFor(settings, label);
    if (hidden.includes(label) || type === 'off') result[label] = 'off';
    else result[label] = type === 'alarm' && canUseAlarms ? 'alarm' : 'notification';
  }
  return result;
}

/** Whether any prayer wants a reminder. */
export function anyReminderWanted(choices: Record<string, ReminderChoice>): boolean {
  return Object.values(choices).some((choice) => choice !== 'off');
}

type BuildRemindersOptions = {
  /** Current time; reminders at or before it are left out. */
  now: Date;
  /** Loaded months, keyed by 0-based month. Days in a missing month are skipped. */
  months: Map<number, MonthTimes>;
  /** Saved per-prayer settings: offsets and fixed times. */
  settings: PrayerSettingsMap;
  /** Each prayer's effective choice, from `reminderChoices`. */
  choices: Record<string, ReminderChoice>;
};

/** Reminders for the upcoming days, soonest first. */
export function buildReminders({
  now,
  months,
  settings,
  choices,
}: BuildRemindersOptions): ReminderPlan {
  const reminders: Reminder[] = [];
  const missingDays: string[] = [];
  const fixedTimes = fixedTimesOf(settings);

  for (const day of upcomingDays(now)) {
    const month = months.get(day.getMonth());
    const published = month && getTimesForDay(month, day);
    if (!published) {
      missingDays.push(isoDay(day));
      continue;
    }

    for (const [prayer, time] of Object.entries(applyFixedTimes(published, fixedTimes))) {
      const kind = choices[prayer] ?? 'off';
      if (!time || kind === 'off') continue;

      const [hours, minutes] = time.split(':').map(Number);
      const fireAt = new Date(day);
      fireAt.setHours(hours, minutes - settingsFor(settings, prayer).offset, 0, 0);
      if (fireAt <= now) continue;

      reminders.push({
        id: reminderId(day, prayer),
        kind,
        prayer,
        prayerTime: time,
        fireAt,
        title: `${prayer} Reminder`,
        body: `${prayer} prayer at ${time}.`,
      });
    }
  }

  reminders.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
  return { reminders, missingDays, choices };
}

/** What a run has to change in one scheduler. */
export type ReminderDiff = {
  /** Reminders that are missing or differ from what's scheduled, soonest first. */
  toSchedule: Reminder[];
  /** Ids of scheduled reminders that are no longer wanted. */
  toCancel: string[];
};

/**
 * Compares the plan's reminders of one kind with that scheduler's reminders. Unchanged
 * reminders are left alone. On a day the plan had no times for, a scheduled reminder is kept
 * while its prayer still uses this scheduler, and cancelled otherwise.
 */
export function diffReminders(
  plan: ReminderPlan,
  kind: ReminderType,
  scheduled: ScheduledReminder[]
): ReminderDiff {
  const wanted = plan.reminders.filter((r) => r.kind === kind);
  const scheduledById = new Map(scheduled.map((s) => [s.id, s]));
  const wantedIds = new Set(wanted.map((r) => r.id));
  const missingDays = new Set(plan.missingDays);

  const toSchedule = wanted.filter((r) => {
    const existing = scheduledById.get(r.id);
    return !existing || existing.fireAt !== r.fireAt.getTime() || existing.body !== r.body;
  });

  const toCancel = scheduled
    .filter((s) => {
      if (wantedIds.has(s.id)) return false;
      const parsed = parseReminderId(s.id);
      return !(parsed && missingDays.has(parsed.day) && plan.choices[parsed.prayer] === kind);
    })
    .map((s) => s.id);

  return { toSchedule, toCancel };
}

type PlanSyncOptions = {
  /** The reminders a run wants. */
  plan: ReminderPlan;
  /** Prayer reminder notifications scheduled now. */
  notifications: ScheduledReminder[];
  /** Prayer alarms scheduled now. */
  alarms: ScheduledReminder[];
};

/** What a run has to change in both schedulers. */
export type SyncChanges = {
  /** Reminders to schedule as notifications, soonest first. */
  scheduleNotifications: Reminder[];
  /** Reminders to schedule as alarms, soonest first. */
  scheduleAlarms: Reminder[];
  /** Ids of notifications to cancel. */
  cancelNotifications: string[];
  /** Ids of alarms to cancel. */
  cancelAlarms: string[];
};

/**
 * Diffs the plan against both schedulers. Each reminder lives in exactly one: its copy in the
 * other scheduler is cancelled, as is anything no longer wanted.
 */
export function planSync({ plan, notifications, alarms }: PlanSyncOptions): SyncChanges {
  const n = diffReminders(plan, 'notification', notifications);
  const a = diffReminders(plan, 'alarm', alarms);
  return {
    scheduleNotifications: n.toSchedule,
    scheduleAlarms: a.toSchedule,
    cancelNotifications: n.toCancel,
    cancelAlarms: a.toCancel,
  };
}
