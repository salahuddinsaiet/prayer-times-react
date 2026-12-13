/** How a prayer's reminder is delivered, or `off` for no reminder. */
export type PrayerReminderChoice = 'off' | 'notification' | 'alarm';

/** How a reminder is delivered: a notification, or an alarm that rings (Android only). */
export type ReminderType = Exclude<PrayerReminderChoice, 'off'>;

/** One prayer's own settings. */
export type PrayerSettings = {
  /** Reminder for this prayer. A saved `alarm` counts as `notification` where alarms aren't available. */
  type: PrayerReminderChoice;
  /** Minutes before the prayer time the reminder fires, 0–60. */
  offset: number;
  /** `HH:MM` (24 h) that replaces the published time every day; missing = use the published time. */
  fixedTime?: string;
};

/** Settings of every prayer, keyed by display name (`Fajr`, `Thur`, `Asr(S)`, …). */
export type PrayerSettingsMap = Record<string, PrayerSettings>;

/** A prayer's settings before the user changes anything: no reminder, 5 minutes, no fixed time. */
export const INITIAL_PRAYER_SETTINGS: PrayerSettings = { type: 'off', offset: 5 };

/** What Reset reminder preferences sets every prayer to. */
export const RESET_PRAYER_SETTINGS: PrayerSettings = { type: 'notification', offset: 5 };

/** A prayer's settings, or the initial ones if it has none saved. */
export function settingsFor(all: PrayerSettingsMap, label: string): PrayerSettings {
  return all[label] ?? INITIAL_PRAYER_SETTINGS;
}

/** Every prayer in `labels` gets `type` and `offset`; fixed times and other prayers are kept. */
export function withEveryReminder(
  all: PrayerSettingsMap,
  labels: readonly string[],
  type: PrayerReminderChoice,
  offset: number
): PrayerSettingsMap {
  const result = { ...all };
  for (const label of new Set([...labels, ...Object.keys(all)])) {
    result[label] = { ...settingsFor(all, label), type, offset };
  }
  return result;
}

/** Every prayer back to Notification, 5 minutes, with fixed times deleted. */
export function resetAll(all: PrayerSettingsMap, labels: readonly string[]): PrayerSettingsMap {
  const result: PrayerSettingsMap = {};
  for (const label of new Set([...labels, ...Object.keys(all)])) {
    result[label] = { ...RESET_PRAYER_SETTINGS };
  }
  return result;
}

/** Fixed times of the prayers that have one, keyed by display name. */
export function fixedTimesOf(all: PrayerSettingsMap): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [label, { fixedTime }] of Object.entries(all)) {
    if (fixedTime) result[label] = fixedTime;
  }
  return result;
}
