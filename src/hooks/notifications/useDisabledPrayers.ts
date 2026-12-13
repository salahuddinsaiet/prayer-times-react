import { useSyncExternalStore } from 'react';
import { subscribeDisabledPrayers, getDisabledPrayers, setDisabledPrayers } from '@/stores';
import { syncPrayerReminders } from '@/services/notifications/scheduleReminders';

// Hidden prayers. Hiding happens in the prayer settings popup; showing in Settings → Preferences.
function useDisabledPrayers() {
  const disabledPrayers = useSyncExternalStore(subscribeDisabledPrayers, getDisabledPrayers);

  const isPrayerDisabled = (name: string) => disabledPrayers.includes(name);

  // Back on Home with its kept settings, and its reminders re-synced.
  const showPrayer = (name: string) => {
    setDisabledPrayers(disabledPrayers.filter((p) => p !== name));
    syncPrayerReminders();
  };

  return { disabledPrayers, isPrayerDisabled, showPrayer };
}

export default useDisabledPrayers;
