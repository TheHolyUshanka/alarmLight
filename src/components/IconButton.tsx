import { StyleSheet } from 'react-native';

import { colors, radii } from '../theme';
import { ScalePressable } from './ScalePressable';
import type { RenderIcon } from './types';

type IconButtonProps = {
  renderIcon: RenderIcon;
  accessibilityLabel: string;
  onPress: () => void;
  size?: number;
};

export function IconButton({ renderIcon, accessibilityLabel, onPress, size = 48 }: IconButtonProps) {
  return (
    <ScalePressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={[styles.button, { width: size, height: size }]}
    >
      {renderIcon({ color: colors.textPrimary, size: size * 0.46 })}
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
