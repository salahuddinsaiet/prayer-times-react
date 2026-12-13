import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from '@rneui/themed';
import type { Colors } from '@rneui/themed';
import { getPrayerIcon } from '@/utils/prayerNames';
import type { ReminderLine } from '@/utils/reminderLine';

type PrayerTimeRowProps = {
  /** Prayer name (e.g. "Fajr", "Thur"). */
  name: string;
  /** Formatted time string (e.g. "05:30"). */
  time: string;
  /** Whether this is the current/upcoming prayer. */
  isHighlighted: boolean;
  /** Whether `time` is the user's fixed time (shows a faded `*` before it). */
  isFixed: boolean;
  /** The reminder line shown under the name. */
  reminder: ReminderLine;
  /** Theme colors object. */
  colors: Colors;
  /** Called on long-press to open settings popup. */
  onLongPress: () => void;
};

const PrayerTimeRow = ({
  name,
  time,
  isHighlighted,
  isFixed,
  reminder,
  colors,
  onLongPress,
}: PrayerTimeRowProps) => {
  // Faded like the `*`: text colour, or primary in the highlighted row, at ~50% alpha.
  const fadedColor = (isHighlighted ? colors.primary : colors.text) + '80';

  return (
    <Pressable
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.timeRow,
        {
          borderColor: isHighlighted ? colors.primary : colors.bgLight,
          backgroundColor: pressed ? colors.primary + '20' : 'transparent',
        },
      ]}
    >
      <View>
        <View style={styles.timeLabel}>
          <Icon
            name={getPrayerIcon(name)}
            type="feather"
            size={16}
            color={isHighlighted ? colors.primary : colors.text + '80'}
          />
          <Text style={[styles.timeName, isHighlighted && { color: colors.primary }]}>{name}</Text>
        </View>
        <View style={styles.reminderLine}>
          <Icon name={reminder.icon} type={reminder.iconType} size={11} color={fadedColor} />
          <Text style={[styles.reminderText, { color: fadedColor }]}>{reminder.text}</Text>
        </View>
      </View>
      <Text style={[styles.timeValue, isHighlighted && { color: colors.primary }]}>
        {isFixed && <Text style={{ color: fadedColor }}>* </Text>}
        {time}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  timeLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timeName: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
  },
  // Lines up with the name: prayer icon (16) + gap (10).
  reminderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 26,
    marginTop: 1,
  },
  reminderText: {
    fontSize: 11,
    fontFamily: 'Inter-Medium',
  },
  timeValue: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    opacity: 0.9,
  },
});

export default PrayerTimeRow;
