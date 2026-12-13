import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getNotificationPermission } from '@/services/notifications/notification';

/**
 * Whether notifications are allowed (prayer alarms need them too). It can change in Android
 * settings while the app is in the background, so it's checked again when the screen using
 * this regains focus and when the app returns to the foreground.
 */
function useAlarmPermissions() {
  // Assume allowed until checked, so Preview rows don't flash disabled on open.
  const [notificationsAllowed, setNotificationsAllowed] = useState(true);

  const refresh = useCallback(async () => {
    const { granted } = await getNotificationPermission();
    setNotificationsAllowed(granted);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  // `refresh` re-checks at once, e.g. after the permission dialog, which doesn't reliably
  // change the app state.
  return { notificationsAllowed, refresh };
}

export default useAlarmPermissions;
