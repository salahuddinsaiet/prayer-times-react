import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Linking } from 'react-native';
import {
  getDisabledPrayers,
  getPrayerSettings,
  isRemindersPaused,
  setDisabledPrayers,
  setPrayerSettings,
  subscribeRemindersPaused,
} from '@/stores';
import { alarmsAvailable } from '@/services/alarms/alarm';
import {
  getNotificationPermission,
  requestNotificationPermission,
} from '@/services/notifications/notification';
import { ensureChannelsExist } from '@/services/notifications/setup';
import { syncPrayerReminders } from '@/services/notifications/scheduleReminders';
import useAlarmPermissions from '@/hooks/notifications/useAlarmPermissions';
import type { PrayerReminderChoice } from '@/utils/prayerSettings';

/** The popup's unsaved values. */
export type PrayerSettingsDraft = {
  /** Whether the prayer is hidden from Home (and muted). */
  hidden: boolean;
  /** Reminder type; a saved Alarm reads as Notification where alarms aren't available. */
  type: PrayerReminderChoice;
  /** Minutes before the prayer time the reminder fires, 0–60. */
  offset: number;
  /** `HH:MM` replacing the published time; missing = use the published time. */
  fixedTime?: string;
};

/**
 * What the Reminder section shows: the chips and slider, the same greyed while paused, or the
 * Allow message while notification permission is missing (paused wins when both apply).
 */
export type ReminderSectionState = 'normal' | 'paused' | 'permission';

function initialDraft(prayer: string): PrayerSettingsDraft {
  const { type, offset, fixedTime } = getPrayerSettings(prayer);
  return {
    hidden: getDisabledPrayers().includes(prayer),
    type: type === 'alarm' && !alarmsAvailable() ? 'notification' : type,
    offset,
    fixedTime,
  };
}

/** The prayer the popup shows and its unsaved values. */
type Shown = {
  /** Prayer display name. */
  prayer: string;
  /** Unsaved values. */
  draft: PrayerSettingsDraft;
};

/**
 * Draft state of the prayer settings popup for `prayer` (null = closed). The draft is read
 * from the stores each time a prayer opens, and kept (with its prayer) while closing so the
 * fade-out doesn't flash empty values. Nothing is saved until `save()`.
 */
function usePrayerSettingsPopup(prayer: string | null) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [lastPrayer, setLastPrayer] = useState<string | null>(null);
  if (prayer !== lastPrayer) {
    setLastPrayer(prayer);
    if (prayer) setShown({ prayer, draft: initialDraft(prayer) });
  }

  const paused = useSyncExternalStore(subscribeRemindersPaused, isRemindersPaused);
  const { notificationsAllowed, refresh } = useAlarmPermissions();

  // Permission granted (from Allow, or in Android settings): start the saved reminders now,
  // not on the next app open.
  const wasAllowed = useRef(notificationsAllowed);
  useEffect(() => {
    if (notificationsAllowed && !wasAllowed.current) {
      ensureChannelsExist().then(() => syncPrayerReminders());
    }
    wasAllowed.current = notificationsAllowed;
  }, [notificationsAllowed]);

  const reminderSection: ReminderSectionState = paused
    ? 'paused'
    : notificationsAllowed
    ? 'normal'
    : 'permission';

  const update = (changes: Partial<PrayerSettingsDraft>) =>
    setShown((current) => current && { ...current, draft: { ...current.draft, ...changes } });

  // Asks while Android still lets us; once blocked, only the app's Android settings can allow it.
  async function allow() {
    const { granted, canAskAgain } = await getNotificationPermission();
    if (!granted && !canAskAgain) {
      Linking.openSettings();
      return;
    }
    if (!granted) await requestNotificationPermission();
    await refresh();
  }

  function save() {
    if (!shown) return;
    const { prayer, draft } = shown;
    const { hidden, type, offset, fixedTime } = draft;
    setPrayerSettings(prayer, { type, offset, ...(fixedTime && { fixedTime }) });

    const disabled = getDisabledPrayers();
    if (hidden !== disabled.includes(prayer)) {
      setDisabledPrayers(hidden ? [...disabled, prayer] : disabled.filter((p) => p !== prayer));
    }
    syncPrayerReminders();
  }

  return {
    /** The last opened prayer, kept while the popup fades out. */
    shownPrayer: shown?.prayer ?? null,
    draft: shown?.draft ?? null,
    update,
    reminderSection,
    canUseAlarms: alarmsAvailable(),
    allow,
    save,
  };
}

export default usePrayerSettingsPopup;
