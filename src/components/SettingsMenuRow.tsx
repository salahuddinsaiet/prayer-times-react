import { StyleSheet, TouchableOpacity } from 'react-native';
import { Icon, Text, useTheme } from '@rneui/themed';

type SettingsMenuRowProps = {
  /** Section name shown as the row label. */
  label: string;
  /** Feather icon name shown on the left. */
  iconName: string;
  /** Called when the row is pressed. */
  onPress: () => void;
  /** Feather icon name shown on the right. Defaults to a chevron; `null` shows none. */
  trailingIconName?: string | null;
  /** Fades the row and ignores presses. */
  disabled?: boolean;
};

export default function SettingsMenuRow({
  label,
  iconName,
  onPress,
  trailingIconName = 'chevron-right',
  disabled,
}: SettingsMenuRowProps) {
  const { theme } = useTheme();

  return (
    <TouchableOpacity
      style={[styles.row, disabled && styles.disabled]}
      onPress={onPress}
      activeOpacity={0.6}
      disabled={disabled}
    >
      <Icon name={iconName} type="feather" size={20} color={theme.colors.text} />
      <Text style={styles.label}>{label}</Text>
      {trailingIconName && (
        <Icon name={trailingIconName} type="feather" size={22} color={theme.colors.text} />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 4,
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    flex: 1,
    fontSize: 16,
  },
});
