import type { MonthTimes } from '../monthTimes';
import type { PrayerSettings, PrayerSettingsMap } from '../prayerSettings';
import {
  EMPTY_PLAN,
  anyReminderWanted,
  buildReminders,
  diffReminders,
  planSync,
  reminderChoices,
  upcomingDays,
  type ReminderPlan,
  type ScheduledReminder,
} from '../reminderPlan';

const LABELS = ['Fajr', 'Dhuhr', 'Isha'];
const day = { Fajr: '05:00', Dhuhr: '12:30', Isha: '20:00' };

// Every day of a month (0-based) in 2026 gets the same times.
function month(m: number, times: Record<string, string> = day): MonthTimes {
  const last = new Date(2026, m + 1, 0).getDate();
  const result: MonthTimes = {};
  for (let d = 1; d <= last; d++) {
    result[`${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`] = times;
  }
  return result;
}

// Every prayer gets `base`, with `overrides` per prayer.
function settingsOf(
  base: PrayerSettings = { type: 'notification', offset: 10 },
  overrides: PrayerSettingsMap = {}
): PrayerSettingsMap {
  return { ...Object.fromEntries(LABELS.map((l) => [l, base])), ...overrides };
}

type BuildOptions = {
  /** Saved settings; default every prayer Notification, 10 min. */
  settings?: PrayerSettingsMap;
  /** Hidden prayers. */
  hidden?: string[];
  /** Whether the alarm module exists. */
  canUseAlarms?: boolean;
};

function build(
  now: Date,
  months: Map<number, MonthTimes>,
  { settings = settingsOf(), hidden = [], canUseAlarms = true }: BuildOptions = {}
) {
  const choices = reminderChoices({ settings, hidden, labels: LABELS, canUseAlarms });
  return buildReminders({ now, months, settings, choices });
}

// What a successful run leaves scheduled in one scheduler.
function asScheduled(plan: ReminderPlan, kind?: 'notification' | 'alarm'): ScheduledReminder[] {
  return plan.reminders
    .filter((r) => !kind || r.kind === kind)
    .map((r) => ({ id: r.id, fireAt: r.fireAt.getTime(), body: r.body }));
}

describe('upcomingDays', () => {
  it('returns midnight of today and the next 6 days', () => {
    const days = upcomingDays(new Date(2026, 9, 15, 14, 30));
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual(new Date(2026, 9, 15));
    expect(days[6]).toEqual(new Date(2026, 9, 21));
  });
});

describe('reminderChoices', () => {
  it('treats hidden and Off prayers as off, and Alarm as Notification without the module', () => {
    const settings = settingsOf(
      { type: 'alarm', offset: 5 },
      { Dhuhr: { type: 'off', offset: 5 } }
    );
    expect(
      reminderChoices({ settings, hidden: ['Isha'], labels: LABELS, canUseAlarms: true })
    ).toEqual({ Fajr: 'alarm', Dhuhr: 'off', Isha: 'off' });
    expect(reminderChoices({ settings, hidden: [], labels: LABELS, canUseAlarms: false })).toEqual({
      Fajr: 'notification',
      Dhuhr: 'off',
      Isha: 'notification',
    });
  });

  it('counts prayers with nothing saved as off', () => {
    const choices = reminderChoices({
      settings: {},
      hidden: [],
      labels: LABELS,
      canUseAlarms: true,
    });
    expect(anyReminderWanted(choices)).toBe(false);
  });
});

describe('buildReminders', () => {
  const months = new Map([[9, month(9)]]);

  it("covers today's remaining prayers plus 6 full days, soonest first", () => {
    const { reminders, missingDays } = build(new Date(2026, 9, 15, 14, 0), months);

    // Today: only Isha left. Next 6 days: 3 each.
    expect(reminders).toHaveLength(1 + 6 * 3);
    expect(missingDays).toEqual([]);
    expect(reminders[0].id).toBe('prayer_reminder:2026-10-15:Isha');
    expect(reminders[1].id).toBe('prayer_reminder:2026-10-16:Fajr');
    const times = reminders.map((r) => r.fireAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('fires the offset before the prayer time', () => {
    const { reminders } = build(new Date(2026, 9, 15, 14, 0), months);
    expect(reminders[0].fireAt).toEqual(new Date(2026, 9, 15, 19, 50));
    expect(reminders[0].title).toBe('Isha Reminder');
    expect(reminders[0].body).toBe('Isha prayer at 20:00.');
    expect(reminders[0].prayerTime).toBe('20:00');
    expect(reminders[0].kind).toBe('notification');
  });

  it("uses each prayer's own offset", () => {
    const settings = settingsOf(undefined, {
      Fajr: { type: 'notification', offset: 30 },
      Isha: { type: 'notification', offset: 0 },
    });
    const { reminders } = build(new Date(2026, 9, 15, 0, 0), months, { settings });
    expect(reminders[0].fireAt).toEqual(new Date(2026, 9, 15, 4, 30));
    expect(reminders[1].fireAt).toEqual(new Date(2026, 9, 15, 12, 20));
    // Before = 0 fires at the prayer time.
    expect(reminders[2].fireAt).toEqual(new Date(2026, 9, 15, 20, 0));
  });

  it('uses the fixed time instead of the published one', () => {
    const settings = settingsOf(undefined, {
      Isha: { type: 'alarm', offset: 10, fixedTime: '21:15' },
    });
    const { reminders } = build(new Date(2026, 9, 15, 14, 0), months, { settings });
    expect(reminders[0]).toMatchObject({
      prayer: 'Isha',
      kind: 'alarm',
      prayerTime: '21:15',
      fireAt: new Date(2026, 9, 15, 21, 5),
      body: 'Isha prayer at 21:15.',
    });
  });

  it('skips a fixed time that has already passed today', () => {
    const settings = settingsOf(undefined, {
      Isha: { type: 'notification', offset: 10, fixedTime: '13:00' },
    });
    const { reminders } = build(new Date(2026, 9, 15, 14, 0), months, { settings });
    expect(reminders[0].id).toBe('prayer_reminder:2026-10-16:Fajr');
  });

  it('gives Off prayers no reminder', () => {
    const settings = settingsOf(undefined, { Dhuhr: { type: 'off', offset: 10 } });
    const { reminders } = build(new Date(2026, 9, 15, 0, 0), months, { settings });
    expect(reminders.some((r) => r.prayer === 'Dhuhr')).toBe(false);
    expect(reminders).toHaveLength(7 * 2);
  });

  it('leaves out a reminder whose fire time has passed even if the prayer has not', () => {
    const { reminders } = build(new Date(2026, 9, 15, 19, 55), months);
    expect(reminders[0].id).toBe('prayer_reminder:2026-10-16:Fajr');
  });

  it('leaves out hidden prayers, whatever their type', () => {
    const settings = settingsOf(undefined, { Dhuhr: { type: 'alarm', offset: 10 } });
    const { reminders } = build(new Date(2026, 9, 15, 0, 0), months, {
      settings,
      hidden: ['Dhuhr'],
    });
    expect(reminders.some((r) => r.prayer === 'Dhuhr')).toBe(false);
    expect(reminders).toHaveLength(7 * 2);
  });

  it('makes a saved Alarm a notification without the alarm module', () => {
    const settings = settingsOf({ type: 'alarm', offset: 10 });
    const { reminders } = build(new Date(2026, 9, 15, 0, 0), months, {
      settings,
      canUseAlarms: false,
    });
    expect(reminders.every((r) => r.kind === 'notification')).toBe(true);
  });

  it('skips and reports days whose month is not loaded', () => {
    const { reminders, missingDays } = build(new Date(2026, 9, 28, 0, 0), months);
    expect(missingDays).toEqual(['2026-11-01', '2026-11-02', '2026-11-03']);
    expect(reminders).toHaveLength(4 * 3);
  });

  it('uses both months when the window crosses into the next one', () => {
    const both = new Map([
      [9, month(9)],
      [10, month(10)],
    ]);
    const { reminders, missingDays } = build(new Date(2026, 9, 28, 0, 0), both);
    expect(missingDays).toEqual([]);
    expect(reminders.at(-1)?.id).toBe('prayer_reminder:2026-11-03:Isha');
  });

  it("uses 28 Feb's times on 29 Feb", () => {
    const { reminders, missingDays } = build(
      new Date(2028, 1, 29, 0, 0),
      new Map([
        [1, month(1)],
        [2, month(2)],
      ])
    );
    expect(missingDays).toEqual([]);
    expect(reminders[0].id).toBe('prayer_reminder:2028-02-29:Fajr');
  });
});

describe('diffReminders', () => {
  const months = new Map([[9, month(9)]]);
  const now = new Date(2026, 9, 15, 0, 0);

  it('schedules everything when nothing is scheduled', () => {
    const plan = build(now, months);
    const { toSchedule, toCancel } = diffReminders(plan, 'notification', []);
    expect(toSchedule).toHaveLength(21);
    expect(toCancel).toEqual([]);
  });

  it('changes nothing when the schedule already matches', () => {
    const plan = build(now, months);
    expect(diffReminders(plan, 'notification', asScheduled(plan))).toEqual({
      toSchedule: [],
      toCancel: [],
    });
  });

  it('schedules only the missing ones after a run was cut off', () => {
    const plan = build(now, months);
    const partial = asScheduled(plan).slice(0, 5);
    const { toSchedule, toCancel } = diffReminders(plan, 'notification', partial);
    expect(toSchedule.map((r) => r.id)).toEqual(plan.reminders.slice(5).map((r) => r.id));
    expect(toCancel).toEqual([]);
  });

  it('cancels only the hidden prayer', () => {
    const before = build(now, months);
    const after = build(now, months, { hidden: ['Fajr'] });
    const { toSchedule, toCancel } = diffReminders(after, 'notification', asScheduled(before));
    expect(toSchedule).toEqual([]);
    expect(toCancel).toHaveLength(7);
    expect(toCancel.every((id) => id.endsWith(':Fajr'))).toBe(true);
  });

  it('reschedules only the prayer whose offset changed', () => {
    const before = build(now, months);
    const after = build(now, months, {
      settings: settingsOf(undefined, { Fajr: { type: 'notification', offset: 15 } }),
    });
    const { toSchedule, toCancel } = diffReminders(after, 'notification', asScheduled(before));
    expect(toSchedule).toHaveLength(7);
    expect(toSchedule.every((r) => r.prayer === 'Fajr')).toBe(true);
    expect(toCancel).toEqual([]);
  });

  it('reschedules only days whose times changed (new area)', () => {
    const before = build(now, months);
    const otherArea = month(9);
    otherArea['10-20'] = { ...day, Fajr: '05:03' };
    const after = build(now, new Map([[9, otherArea]]));
    const { toSchedule } = diffReminders(after, 'notification', asScheduled(before));
    expect(toSchedule.map((r) => r.id)).toEqual(['prayer_reminder:2026-10-20:Fajr']);
  });

  it('cancels everything for an empty plan', () => {
    const before = build(now, months);
    const { toSchedule, toCancel } = diffReminders(EMPTY_PLAN, 'notification', asScheduled(before));
    expect(toSchedule).toEqual([]);
    expect(toCancel).toHaveLength(21);
  });

  it('keeps reminders on days whose month could not be loaded', () => {
    const both = new Map([
      [9, month(9)],
      [10, month(10)],
    ]);
    const late = new Date(2026, 9, 28, 0, 0);
    const before = build(late, both);
    const offline = build(late, months);
    const { toCancel } = diffReminders(offline, 'notification', asScheduled(before));
    expect(toCancel).toEqual([]);
  });

  it('cancels reminders from older versions with random ids', () => {
    const plan = build(now, months);
    const old = { id: '3f2a-uuid', body: 'Fajr prayer at 05:00.' };
    const { toCancel } = diffReminders(plan, 'notification', [...asScheduled(plan), old]);
    expect(toCancel).toEqual(['3f2a-uuid']);
  });
});

describe('planSync', () => {
  const months = new Map([[9, month(9)]]);
  const now = new Date(2026, 9, 15, 0, 0);
  const fajrAlarm = settingsOf(undefined, { Fajr: { type: 'alarm', offset: 10 } });

  it('schedules mixed types, each reminder in exactly one scheduler', () => {
    const plan = build(now, months, { settings: fajrAlarm });
    const changes = planSync({ plan, notifications: [], alarms: [] });
    expect(changes.scheduleAlarms).toHaveLength(7);
    expect(changes.scheduleAlarms.every((r) => r.prayer === 'Fajr')).toBe(true);
    expect(changes.scheduleNotifications).toHaveLength(14);
    expect(changes.scheduleNotifications.some((r) => r.prayer === 'Fajr')).toBe(false);
  });

  it("switching one prayer's type schedules it in the new scheduler and cancels the old copy", () => {
    const before = build(now, months);
    const after = build(now, months, { settings: fajrAlarm });
    const changes = planSync({ plan: after, notifications: asScheduled(before), alarms: [] });
    expect(changes.scheduleAlarms.map((r) => r.id)).toEqual(
      after.reminders.filter((r) => r.prayer === 'Fajr').map((r) => r.id)
    );
    expect(changes.scheduleNotifications).toEqual([]);
    expect(changes.cancelNotifications).toEqual(changes.scheduleAlarms.map((r) => r.id));
    expect(changes.cancelAlarms).toEqual([]);
  });

  it('switching back to notifications cancels the alarms', () => {
    const before = build(now, months, { settings: fajrAlarm });
    const after = build(now, months);
    const changes = planSync({
      plan: after,
      notifications: asScheduled(before, 'notification'),
      alarms: asScheduled(before, 'alarm'),
    });
    expect(changes.scheduleNotifications).toHaveLength(7);
    expect(changes.scheduleAlarms).toEqual([]);
    expect(changes.cancelAlarms).toHaveLength(7);
    expect(changes.cancelNotifications).toEqual([]);
  });

  it('cancels both schedulers for an empty plan (paused or every prayer Off)', () => {
    const before = asScheduled(build(now, months));
    const changes = planSync({ plan: EMPTY_PLAN, notifications: before, alarms: before });
    expect(changes.scheduleNotifications).toEqual([]);
    expect(changes.scheduleAlarms).toEqual([]);
    expect(changes.cancelNotifications).toHaveLength(21);
    expect(changes.cancelAlarms).toHaveLength(21);
  });

  it('schedules everything again after un-pausing', () => {
    const plan = build(now, months, { settings: fajrAlarm });
    const changes = planSync({ plan, notifications: [], alarms: [] });
    expect(changes.scheduleNotifications.length + changes.scheduleAlarms.length).toBe(21);
  });

  it('changes nothing on a second run', () => {
    const plan = build(now, months, { settings: fajrAlarm });
    const changes = planSync({
      plan,
      notifications: asScheduled(plan, 'notification'),
      alarms: asScheduled(plan, 'alarm'),
    });
    expect(changes).toEqual({
      scheduleNotifications: [],
      scheduleAlarms: [],
      cancelNotifications: [],
      cancelAlarms: [],
    });
  });

  describe('on days whose month could not be loaded', () => {
    const both = new Map([
      [9, month(9)],
      [10, month(10)],
    ]);
    const late = new Date(2026, 9, 28, 0, 0);
    const novemberIds = (scheduled: ScheduledReminder[]) =>
      scheduled.filter((s) => s.id.includes(':2026-11-')).map((s) => s.id);

    it('keeps a reminder in its prayer’s current scheduler', () => {
      const before = build(late, both, { settings: fajrAlarm });
      const offline = build(late, months, { settings: fajrAlarm });
      const changes = planSync({
        plan: offline,
        notifications: asScheduled(before, 'notification'),
        alarms: asScheduled(before, 'alarm'),
      });
      expect(changes.cancelNotifications).toEqual([]);
      expect(changes.cancelAlarms).toEqual([]);
    });

    it('cancels the old copy when the prayer switched type', () => {
      const before = build(late, both);
      const notifications = asScheduled(before);
      const offline = build(late, months, { settings: fajrAlarm });
      const changes = planSync({ plan: offline, notifications, alarms: [] });
      const cancelledNovember = novemberIds(
        notifications.filter((s) => changes.cancelNotifications.includes(s.id))
      );
      expect(cancelledNovember).toHaveLength(3);
      expect(cancelledNovember.every((id) => id.endsWith(':Fajr'))).toBe(true);
    });

    it('cancels reminders of a prayer that is now Off or hidden', () => {
      const before = build(late, both);
      const notifications = asScheduled(before);
      const offline = build(late, months, {
        settings: settingsOf(undefined, { Dhuhr: { type: 'off', offset: 10 } }),
        hidden: ['Isha'],
      });
      const changes = planSync({ plan: offline, notifications, alarms: [] });
      const cancelledNovember = novemberIds(
        notifications.filter((s) => changes.cancelNotifications.includes(s.id))
      );
      expect(cancelledNovember).toHaveLength(6);
      expect(cancelledNovember.some((id) => id.endsWith(':Fajr'))).toBe(false);
    });
  });
});
