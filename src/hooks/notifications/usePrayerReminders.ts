import { useSyncExternalStore } from 'react';
import { ToastAndroid } from 'react-native';
import { requestNotificationPermission } from '@/services/notifications/notification';
import { ensureChannelsExist } from '@/services/notifications/setup';
import { syncPrayerReminders } from '@/services/notifications/scheduleReminders';
import { sendPreviewNotification } from '@/services/notifications/testNotification';
import {
  isRemindersPaused,
  resetPrayerSettings,
  setRemindersPaused,
  subscribeRemindersPaused,
} from '@/stores';
import { alarmsAvailable, testAlarm } from '@/services/alarms/alarm';
import type { ReminderType } from '@/utils/prayerSettings';
import log from '@/utils/logger';

// App-wide prayer reminder preferences (Settings → Preferences).
function usePrayerReminders() {
  const paused = useSyncExternalStore(subscribeRemindersPaused, isRemindersPaused);

  // Applies at once: paused cancels every reminder, unpaused schedules them as saved.
  function setPaused(value: boolean) {
    setRemindersPaused(value);
    syncPrayerReminders();
  }

  // Every prayer → Notification, 5 min, fixed times deleted; hidden prayers and Pause are kept.
  // Saved whatever the permission answer: reminders start on the first sync once allowed.
  async function resetPreferences() {
    resetPrayerSettings();
    await requestNotificationPermission();
    await ensureChannelsExist();
    syncPrayerReminders();
  }

  // Sends a reminder of this type 5 seconds from now: the test alarm or a preview notification.
  async function previewReminder(type: ReminderType) {
    try {
      if (type === 'alarm') await testAlarm();
      else await sendPreviewNotification();
      ToastAndroid.show('Reminder preview in 5 seconds', ToastAndroid.SHORT);
    } catch (error) {
      log.warn('usePrayerReminders: failed to schedule reminder preview', {
        type: 'preview-reminder',
        reminderType: type,
        error: String(error),
      });
      ToastAndroid.show("Couldn't send the reminder preview", ToastAndroid.SHORT);
    }
  }

  return {
    paused,
    setPaused,
    resetPreferences,
    previewReminder,
    // False on iOS/web and builds without the alarm module: hide Preview alarm.
    canUseAlarms: alarmsAvailable(),
  };
}

export default usePrayerReminders;
