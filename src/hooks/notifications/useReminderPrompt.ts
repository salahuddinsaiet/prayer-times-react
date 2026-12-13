import { useEffect, useState } from 'react';
import {
  getNotificationPermission,
  requestNotificationPermission,
} from '@/services/notifications/notification';
import { ensureChannelsExist } from '@/services/notifications/setup';
import { syncPrayerReminders } from '@/services/notifications/scheduleReminders';
import {
  getAllPrayerSettings,
  hasSeenReminderPrompt,
  setEveryPrayerReminder,
  setReminderPromptSeen,
} from '@/stores';
import log from '@/utils/logger';

/** Minutes before each prayer that Turn on sets, and that the prompt's message names. */
export const PROMPT_REMINDER_OFFSET = 5;

function anyPrayerReminderOn() {
  return Object.values(getAllPrayerSettings()).some((settings) => settings.type !== 'off');
}

// One-time "Get prayer reminders?" prompt on Home. Any answer marks it seen for good.
function useReminderPrompt() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (hasSeenReminderPrompt() || anyPrayerReminderOn()) return;

    let cancelled = false;
    (async () => {
      const { granted, canAskAgain } = await getNotificationPermission();
      // Blocked means the user already refused notifications, so don't ask again.
      if (!granted && !canAskAgain) {
        log.info('useReminderPrompt: skipped, permission blocked', {
          type: 'show-reminder-prompt',
        });
        setReminderPromptSeen();
        return;
      }
      if (!cancelled) setVisible(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function close() {
    setReminderPromptSeen();
    setVisible(false);
  }

  // Saves every prayer as Notification whatever the permission answer: without permission
  // nothing is scheduled, and reminders start on the first sync after notifications are allowed.
  async function turnOn() {
    close();
    setEveryPrayerReminder('notification', PROMPT_REMINDER_OFFSET);
    await requestNotificationPermission();
    await ensureChannelsExist();
    syncPrayerReminders();
  }

  return { visible, turnOn, notNow: close };
}

export default useReminderPrompt;
