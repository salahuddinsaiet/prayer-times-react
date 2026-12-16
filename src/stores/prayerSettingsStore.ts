import getStorage from '@/utils/localStore';
import { PRAYER_LABELS } from '@/utils/prayerNames';
import {
  fixedTimesOf,
  resetAll,
  settingsFor,
  withEveryReminder,
  type PrayerReminderChoice,
  type PrayerSettings,
  type PrayerSettingsMap,
} from '@/utils/prayerSettings';

const KEY = 'prayerSettings';

let listeners: (() => void)[] = [];
let snapshot: PrayerSettingsMap | null = null;

export function subscribePrayerSettings(listener: () => void) {
  listeners = [...listeners, listener];
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}

/** Every saved prayer's settings. Prayers missing here use `INITIAL_PRAYER_SETTINGS`. */
export function getAllPrayerSettings(): PrayerSettingsMap {
  if (!snapshot) {
    const raw = getStorage().getString(KEY);
    snapshot = raw ? (JSON.parse(raw) as PrayerSettingsMap) : {};
  }
  return snapshot;
}

function save(all: PrayerSettingsMap): void {
  getStorage().set(KEY, JSON.stringify(all));
  snapshot = all;
  for (const listener of listeners) {
    listener();
  }
}

export function getPrayerSettings(label: string): PrayerSettings {
  return settingsFor(getAllPrayerSettings(), label);
}

export function setPrayerSettings(label: string, settings: PrayerSettings): void {
  save({ ...getAllPrayerSettings(), [label]: settings });
}

/** Every prayer gets `type` and `offset`; fixed times are kept. */
export function setEveryPrayerReminder(type: PrayerReminderChoice, offset: number): void {
  save(withEveryReminder(getAllPrayerSettings(), PRAYER_LABELS, type, offset));
}

/** Reset reminder preferences: every prayer → Notification, 5 minutes, fixed times deleted. */
export function resetPrayerSettings(): void {
  save(resetAll(getAllPrayerSettings(), PRAYER_LABELS));
}

/** Fixed times keyed by display name, for `applyFixedTimes`. */
export function getFixedTimes(): Record<string, string> {
  return fixedTimesOf(getAllPrayerSettings());
}
