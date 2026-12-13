import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Text } from '@rneui/themed';

import Page from '@/components/Page';
import Card from '@/components/Card';
import SettingsSwitchRow from '@/components/SettingsSwitchRow';
import SettingsToggleRow from '@/components/SettingsToggleRow';
import SettingsMenuRow from '@/components/SettingsMenuRow';
import ConfirmPopup from '@/components/ConfirmPopup';
import useDisabledPrayers from '@/hooks/notifications/useDisabledPrayers';
import usePrayerReminders from '@/hooks/notifications/usePrayerReminders';
import useAlarmPermissions from '@/hooks/notifications/useAlarmPermissions';
import { PRAYER_LABELS } from '@/utils/prayerNames';

export default function PreferenceSettings() {
  const { disabledPrayers, showPrayer } = useDisabledPrayers();
  const { paused, setPaused, resetPreferences, previewReminder, canUseAlarms } =
    usePrayerReminders();
  const { notificationsAllowed } = useAlarmPermissions();
  const [resetPopupVisible, setResetPopupVisible] = useState(false);

  const hiddenPrayers = PRAYER_LABELS.filter((label) => disabledPrayers.includes(label));

  return (
    <Page title="Preferences" options={{ headerBackVisible: true }} contentStyle={styles.content}>
      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <SettingsSwitchRow label="Pause all reminders" value={paused} onValueChange={setPaused} />
        </Card>
        <Card title="Hidden prayers" gap={16}>
          {hiddenPrayers.length === 0 ? (
            <Text style={styles.hint}>
              No hidden prayers. Long-press a prayer on Home to hide it.
            </Text>
          ) : (
            hiddenPrayers.map((prayer) => (
              <SettingsToggleRow
                key={prayer}
                label={prayer}
                title="Show"
                onPress={() => showPrayer(prayer)}
              />
            ))
          )}
        </Card>
        <Card gap={20}>
          <SettingsMenuRow
            label="Preview notification"
            iconName="bell"
            disabled={!notificationsAllowed}
            onPress={() => previewReminder('notification')}
          />
          {canUseAlarms && (
            <SettingsMenuRow
              label="Preview alarm"
              iconName="clock"
              disabled={!notificationsAllowed}
              onPress={() => previewReminder('alarm')}
            />
          )}
          <SettingsMenuRow
            label="Reset reminder preferences"
            iconName="rotate-ccw"
            trailingIconName={null}
            onPress={() => setResetPopupVisible(true)}
          />
        </Card>
      </ScrollView>
      <ConfirmPopup
        visible={resetPopupVisible}
        title="Reset reminder preferences?"
        message="Every prayer gets a notification 5 minutes before, and fixed times are removed. Hidden prayers stay hidden."
        confirmLabel="Reset"
        dismissLabel="Cancel"
        onConfirm={() => {
          setResetPopupVisible(false);
          resetPreferences();
        }}
        onDismiss={() => setResetPopupVisible(false)}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: 'flex-start',
    paddingTop: 20,
  },
  container: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    gap: 16,
  },
  hint: {
    fontSize: 14,
    opacity: 0.6,
  },
});
