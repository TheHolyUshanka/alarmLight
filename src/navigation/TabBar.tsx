import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePressScale } from '@shared/components/usePressScale';
import { fontSizes, colors, fonts, spacing } from '@theme';

const ICON_SIZE = 26;

export function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;
        const color = isFocused ? colors.textPrimary : colors.textMuted;

        const handlePress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        return (
          <TabBarItem
            key={route.key}
            label={options.title ?? route.name}
            icon={options.tabBarIcon?.({ focused: isFocused, color, size: ICON_SIZE })}
            color={color}
            isFocused={isFocused}
            onPress={handlePress}
          />
        );
      })}
    </View>
  );
}

type TabBarItemProps = {
  label: string;
  icon: ReactNode;
  color: string;
  isFocused: boolean;
  onPress: () => void;
};

function TabBarItem({ label, icon, color, isFocused, onPress }: TabBarItemProps) {
  const { animatedStyle, pressHandlers } = usePressScale(0.85);

  return (
    <Pressable
      {...pressHandlers}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={styles.tab}
    >
      <Animated.View style={animatedStyle}>{icon}</Animated.View>
      <Text style={[styles.label, { color }, isFocused && styles.labelFocused]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.surface,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.detail,
  },
  labelFocused: {
    fontFamily: fonts.bold,
  },
});
