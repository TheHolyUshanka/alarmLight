import { StyleSheet, Text, View } from 'react-native';

import { fontSizes, colors, fonts, spacing } from '@theme';
import type { RenderIcon } from './types';

type EmptyStateProps = {
  renderIcon: RenderIcon;
  title: string;
  description: string;
};

export function EmptyState({ renderIcon, title, description }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>{renderIcon({ color: colors.accent, size: 36 })}</View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  iconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.heading,
    color: colors.textPrimary,
  },
  description: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.button,
    lineHeight: 22,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
