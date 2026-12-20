import { StyleSheet, Switch, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import type { LightPatch } from '../../lights/types';
import { colors, fonts, radii, spacing } from '../../theme';
import { BrightnessSlider } from './BrightnessSlider';
import { TemperatureSlider } from './TemperatureSlider';

type AllLightsCardProps = {
  lightsOn: boolean;
  brightness: number;
  kelvin: number;
  minKelvin: number;
  maxKelvin: number;
  disabled?: boolean;
  onChange: (patch: LightPatch) => void;
};

/** One control for every saved light. Each device keeps the closest temperature it supports. */
export function AllLightsCard({
  lightsOn,
  brightness,
  kelvin,
  minKelvin,
  maxKelvin,
  disabled = false,
  onChange,
}: AllLightsCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <MaterialCommunityIcons name="lightbulb-group" size={26} color={colors.accent} />
        <View style={styles.titleBlock}>
          <Text style={styles.name}>All lights</Text>
          <Text style={styles.subtitle}>Each light uses the closest temperature it can.</Text>
        </View>
        <Switch
          value={lightsOn}
          disabled={disabled}
          onValueChange={(on) => onChange({ on })}
          trackColor={{ false: colors.track, true: colors.accent }}
          thumbColor={colors.textPrimary}
          accessibilityLabel={lightsOn ? 'Turn off all lights' : 'Turn on all lights'}
        />
      </View>
      <BrightnessSlider
        value={brightness}
        disabled={disabled}
        onCommit={(next) => onChange({ brightness: next })}
      />
      <TemperatureSlider
        kelvin={kelvin}
        minKelvin={minKelvin}
        maxKelvin={maxKelvin}
        disabled={disabled}
        onCommit={(next) => onChange({ kelvin: next })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.textPrimary,
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
});
