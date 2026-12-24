import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { fontSizes, colors, fonts, radii, spacing } from '@theme';
import { formatClock, type MinutesOfDay } from '@shared/utils/time';

const VARIANTS = {
  sunset: {
    label: 'Sunset',
    iconColor: colors.sunset,
  },
  sunrise: {
    label: 'Sunrise',
    iconColor: colors.sunrise,
  },
} as const;

type SunTimeCardProps = {
  variant: keyof typeof VARIANTS;
  time: MinutesOfDay;
};

export function SunTimeCard({ variant, time }: SunTimeCardProps) {
  const { label, iconColor } = VARIANTS[variant];
  const formattedTime = formatClock(time);

  return (
    <View style={styles.card} accessible accessibilityLabel={`${label} at ${formattedTime}`}>
      <MaterialCommunityIcons name="weather-sunset" size={36} color={iconColor} />
      <View style={styles.textColumn}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.time} adjustsFontSizeToFit numberOfLines={1}>
          {formattedTime}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  textColumn: {
    flexShrink: 1,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.label,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  time: {
    fontFamily: fonts.extraBold,
    fontSize: fontSizes.display,
    fontVariant: ['tabular-nums'],
    color: colors.textPrimary,
    includeFontPadding: false,
  },
});
