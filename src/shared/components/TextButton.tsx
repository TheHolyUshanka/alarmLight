import { Pressable, StyleSheet, Text } from 'react-native';

import { fontSizes, colors, fonts, radii, spacing } from '@theme';

type TextButtonProps = {
  title: string;
  onPress: () => void;
};

/** Low-emphasis button, like the actions in an Android dialog. */
export function TextButton({ title, onPress }: TextButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={spacing.sm}
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
    >
      <Text style={styles.title}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  buttonPressed: {
    backgroundColor: colors.accentSoft,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.button,
    color: colors.accent,
  },
});
