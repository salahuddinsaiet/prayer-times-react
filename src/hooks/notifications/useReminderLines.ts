import { useMemo, useSyncExternalStore } from 'react';
import {
  getAllPrayerSettings,
  isRemindersPaused,
  subscribePrayerSettings,
  subscribeRemindersPaused,
} from '@/stores';
import { alarmsAvailable } from '@/services/alarms/alarm';
import useAlarmPermissions from '@/hooks/notifications/useAlarmPermissions';
import type { DayTimes } from '@/utils/monthTimes';
import { settingsFor } from '@/utils/prayerSettings';
import { reminderChoices } from '@/utils/reminderPlan';
import { reminderLine, type ReminderLine } from '@/utils/reminderLine';

/**
 * The reminder line of each prayer in `times` (effective times), keyed by display name.
 * Updates when settings, the pause switch or notification permission change (permission is
 * re-checked on focus and on return to the foreground).
 */
function useReminderLines(times: DayTimes | null): Record<string, ReminderLine> {
  const settings = useSyncExternalStore(subscribePrayerSettings, getAllPrayerSettings);
  const paused = useSyncExternalStore(subscribeRemindersPaused, isRemindersPaused);
  const { notificationsAllowed } = useAlarmPermissions();

  return useMemo(() => {
    if (!times) return {};
    const labels = Object.keys(times);
    // Hidden prayers aren't on Home, so they don't need to count here.
    const choices = reminderChoices({
      settings,
      hidden: [],
      labels,
      canUseAlarms: alarmsAvailable(),
    });
    const lines: Record<string, ReminderLine> = {};
    for (const label of labels) {
      lines[label] = reminderLine({
        choice: choices[label],
        time: times[label],
        offset: settingsFor(settings, label).offset,
        paused,
        notificationsAllowed,
      });
    }
    return lines;
  }, [times, settings, paused, notificationsAllowed]);
}

export default useReminderLines;
