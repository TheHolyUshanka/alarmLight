import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { RenderIcon } from '../../../components/types';
import { usePressScale } from '../../../components/usePressScale';
import { colors, durations, fonts, spacing } from '../../../theme';

type QuickActionButtonProps = {
  label: string;
  renderIcon: RenderIcon;
  isOn: boolean;
  onToggle: () => void;
  size: number;
};

export function QuickActionButton({ label, renderIcon, isOn, onToggle, size }: QuickActionButtonProps) {
  const { animatedStyle: pressStyle, pressHandlers } = usePressScale(0.9);
  const onProgress = useSharedValue(isOn ? 1 : 0);

  useEffect(() => {
    onProgress.value = withTiming(isOn ? 1 : 0, { duration: durations.toggle });
  }, [isOn, onProgress]);

  const onStyle = useAnimatedStyle(() => ({ opacity: onProgress.value }));

  return (
    <Pressable
      {...pressHandlers}
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: isOn }}
      style={styles.container}
    >
      <Animated.View
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: size / 2 },
          isOn && styles.circleGlow,
          pressStyle,
        ]}
      >
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.onFill, { borderRadius: size / 2 }, onStyle]}
        />
        {renderIcon({ color: colors.textPrimary, size: size * 0.36 })}
      </Animated.View>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  onFill: {
    backgroundColor: colors.accent,
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  circleGlow: {
    borderColor: 'transparent',
    boxShadow: '0 0 18px rgba(143, 134, 255, 0.41)',
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
});
