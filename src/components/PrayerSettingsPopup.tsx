import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import type { ReactNode } from 'react';
import { Button, Icon, Overlay, Slider, Switch, Text, useTheme } from '@rneui/themed';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type {
  PrayerSettingsDraft,
  ReminderSectionState,
} from '@/hooks/notifications/usePrayerSettingsPopup';
import { dateToTime, timeToDate } from '@/utils/fixedTime';
import type { PrayerReminderChoice } from '@/utils/prayerSettings';

type PrayerSettingsPopupProps = {
  /** Whether the popup is shown. */
  visible: boolean;
  /** Prayer display name, e.g. "Isha". */
  prayer: string;
  /** The area's published time for the viewed day, `HH:MM`. */
  publishedTime: string | undefined;
  /** Unsaved values; null before the first open. */
  draft: PrayerSettingsDraft | null;
  /** Changes some draft values. */
  onChange: (changes: Partial<PrayerSettingsDraft>) => void;
  /** What the Reminder section shows. */
  reminderSection: ReminderSectionState;
  /** Whether the Alarm option is offered (Android with the alarm module). */
  canUseAlarms: boolean;
  /** Called by Allow while notification permission is missing. */
  onAllow: () => void;
  /** Called on Save; the popup closes itself. */
  onSave: () => void;
  /** Called on Cancel or backdrop press. */
  onClose: () => void;
};

/** Faded look of inputs that can't be used right now. */
const DISABLED_OPACITY = 0.4;

const TYPE_OPTIONS: { type: PrayerReminderChoice; label: string }[] = [
  { type: 'off', label: 'Off' },
  { type: 'notification', label: 'Notification' },
  { type: 'alarm', label: 'Alarm' },
];

type SettingRowProps = {
  /** Text on the left of the row. */
  label: string;
  /** Faded line under the label, if any. */
  hint?: string;
  /** The control on the right. */
  children: ReactNode;
};

/** Label with an optional hint under it on the left, a control on the right. */
const SettingRow = ({ label, hint, children }: SettingRowProps) => (
  <View style={styles.row}>
    <View style={styles.rowText}>
      <Text style={styles.label}>{label}</Text>
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
    {children}
  </View>
);

const PrayerSettingsPopup = ({
  visible,
  prayer,
  publishedTime,
  draft,
  onChange,
  reminderSection,
  canUseAlarms,
  onAllow,
  onSave,
  onClose,
}: PrayerSettingsPopupProps) => {
  const { theme } = useTheme();
  // iOS has no picker dialog: an inline spinner opens under the row instead.
  const [iosPickerOpen, setIosPickerOpen] = useState(false);

  if (!draft) return null;

  const { hidden, type, offset, fixedTime } = draft;
  const reminderDisabled = hidden || reminderSection === 'paused';
  const sliderDisabled = reminderDisabled || type === 'off';
  // Hidden fades the whole section once, so parts inside only fade on their own when not hidden
  // (opacities would multiply otherwise).
  const chipsFaded = !hidden && reminderSection === 'paused';
  const sliderFaded = !hidden && sliderDisabled;
  const options = TYPE_OPTIONS.filter((o) => o.type !== 'alarm' || canUseAlarms);
  const faded = theme.colors.text + '80';
  const pickerValue = timeToDate(fixedTime ?? publishedTime ?? '12:00');

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: pickerValue,
        mode: 'time',
        is24Hour: true,
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange({ fixedTime: dateToTime(date) });
        },
      });
    } else {
      setIosPickerOpen((open) => !open);
    }
  };

  const close = () => {
    setIosPickerOpen(false);
    onClose();
  };

  return (
    <Overlay
      isVisible={visible}
      onBackdropPress={close}
      animationType="fade"
      overlayStyle={[styles.overlay, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.content}>
        <View style={styles.row}>
          <Text style={styles.title}>{prayer}</Text>
          {publishedTime && (
            <View
              style={[
                styles.tag,
                { backgroundColor: theme.colors.primary + '15', borderColor: theme.colors.primary },
              ]}
            >
              <Text style={[styles.tagText, { color: theme.colors.primary }]}>{publishedTime}</Text>
            </View>
          )}
        </View>

        <SettingRow
          label="Hide prayer"
          hint={hidden ? 'Reminders are turned off for hidden prayers.' : undefined}
        >
          <Switch
            value={hidden}
            onValueChange={(value) => onChange({ hidden: value })}
            // RNEUI paints thumb and track both in primary, hiding the thumb when on
            thumbColor={hidden ? theme.colors.primary : theme.colors.text}
            trackColor={{ true: `${theme.colors.primary}80`, false: theme.colors.sliderTrack }}
          />
        </SettingRow>

        <View style={[styles.section, hidden && styles.disabled]}>
          <SettingRow label="Fixed time" hint={fixedTime ? undefined : 'Uses the actual time.'}>
            <View
              style={[
                styles.pill,
                { backgroundColor: theme.colors.bgLight, borderColor: theme.colors.sliderTrack },
              ]}
            >
              <Pressable disabled={hidden} onPress={openPicker} hitSlop={8}>
                <Text style={[styles.pillText, !fixedTime && { color: faded }]}>
                  {fixedTime ?? 'Not set'}
                </Text>
              </Pressable>
              {fixedTime && (
                <Pressable
                  disabled={hidden}
                  onPress={() => {
                    setIosPickerOpen(false);
                    onChange({ fixedTime: undefined });
                  }}
                  hitSlop={12}
                  accessibilityLabel="Clear fixed time"
                >
                  <Icon name="x" type="feather" size={14} color={faded} />
                </Pressable>
              )}
            </View>
          </SettingRow>
          {Platform.OS === 'ios' && iosPickerOpen && !hidden && (
            <DateTimePicker
              value={pickerValue}
              mode="time"
              display="spinner"
              is24Hour
              onChange={(_, date) => date && onChange({ fixedTime: dateToTime(date) })}
            />
          )}
        </View>

        <View style={[styles.section, hidden && styles.disabled]}>
          <Text style={styles.label}>Reminder</Text>
          {reminderSection === 'permission' ? (
            <>
              <Text style={styles.message}>
                Allow notifications to get reminders for this prayer.
              </Text>
              <Button
                title="Allow"
                size="sm"
                radius="md"
                disabled={hidden}
                onPress={onAllow}
                titleStyle={styles.buttonTitle}
                containerStyle={styles.allowButton}
              />
            </>
          ) : (
            <>
              {reminderSection === 'paused' && !hidden && (
                <Text style={styles.hint}>
                  Reminders are paused. Resume them in Settings → Preferences.
                </Text>
              )}
              <View style={[styles.chips, chipsFaded && styles.disabled]}>
                {options.map((option) => {
                  const selected = option.type === type;
                  return (
                    <TouchableOpacity
                      key={option.type}
                      disabled={reminderDisabled}
                      onPress={() => onChange({ type: option.type })}
                      activeOpacity={0.7}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected
                            ? theme.colors.primary + '15'
                            : theme.colors.bgLight,
                          borderColor: selected ? theme.colors.primary : theme.colors.sliderTrack,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[styles.chipLabel, selected && { color: theme.colors.primary }]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={sliderFaded && styles.disabled}>
                <View style={styles.row}>
                  <Text style={styles.sublabel}>Before</Text>
                  <Text style={styles.sublabel}>
                    {offset === 0 ? 'At prayer time' : `${offset} min`}
                  </Text>
                </View>
                <Slider
                  value={offset}
                  onValueChange={(value) => onChange({ offset: Math.round(value) })}
                  minimumValue={0}
                  maximumValue={60}
                  step={5}
                  disabled={sliderDisabled}
                  allowTouchTrack
                />
              </View>
            </>
          )}
        </View>

        <View style={styles.actions}>
          <Button
            title="Cancel"
            onPress={close}
            type="outline"
            radius="md"
            titleStyle={styles.buttonTitle}
            containerStyle={styles.actionButton}
          />
          <Button
            title="Save"
            onPress={() => {
              setIosPickerOpen(false);
              onSave();
              onClose();
            }}
            radius="md"
            titleStyle={styles.buttonTitle}
            containerStyle={styles.actionButton}
          />
        </View>
      </View>
    </Overlay>
  );
};

const styles = StyleSheet.create({
  overlay: {
    borderRadius: 12,
    padding: 20,
    width: '85%',
  },
  content: {
    gap: 20,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
  },
  tag: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
  },
  section: {
    gap: 8,
  },
  disabled: {
    opacity: DISABLED_OPACITY,
  },
  label: {
    fontSize: 15,
  },
  sublabel: {
    fontSize: 13,
    opacity: 0.8,
  },
  hint: {
    fontSize: 13,
    opacity: 0.6,
  },
  message: {
    fontSize: 13,
    opacity: 0.8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  chips: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipLabel: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
  },
  allowButton: {
    alignSelf: 'flex-end',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
  },
  buttonTitle: {
    fontSize: 13,
  },
});

export default PrayerSettingsPopup;
