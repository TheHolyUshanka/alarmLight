import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { ScalePressable } from '@shared/components/ScalePressable';
import { fontSizes, colors, fonts, radii, spacing } from '@theme';

type PrimaryButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
};

export function PrimaryButton({ title, onPress, disabled }: PrimaryButtonProps) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.primary, disabled && styles.primaryDisabled]}
    >
      <Text style={styles.primaryTitle}>{title}</Text>
    </ScalePressable>
  );
}

type TextFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  onSubmitEditing?: () => void;
  editable?: boolean;
};

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize = 'sentences',
  onSubmitEditing,
  editable = true,
}: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        editable={editable}
        onSubmitEditing={onSubmitEditing}
        style={styles.input}
      />
    </View>
  );
}

type SelectRowProps = {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  disabled?: boolean;
  selected?: boolean;
  busy?: boolean;
  icon: ReactNode;
};

export function SelectRow({ title, subtitle, onPress, disabled, selected, busy, icon }: SelectRowProps) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={[styles.row, selected && styles.rowSelected, disabled && styles.rowDisabled]}
    >
      <View style={styles.icon}>{icon}</View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.rowSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {busy ? <ActivityIndicator color={colors.accent} /> : null}
    </ScalePressable>
  );
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.section}>{children}</Text>;
}

export function Hint({ children, problem = false }: { children: ReactNode; problem?: boolean }) {
  return <Text style={[styles.hint, problem && styles.problem]}>{children}</Text>;
}

const styles = StyleSheet.create({
  primary: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
  },
  primaryDisabled: {
    opacity: 0.4,
  },
  primaryTitle: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.body,
    color: colors.background,
  },
  field: {
    gap: spacing.sm,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.detail,
    color: colors.textSecondary,
  },
  input: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.body,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  row: {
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
  rowSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  icon: {
    width: 28,
    alignItems: 'center',
  },
  rowText: {
    flex: 1,
    gap: spacing.xxs,
  },
  rowTitle: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.body,
    color: colors.textPrimary,
  },
  rowSubtitle: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.detail,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  section: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.detail,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  hint: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.label,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  problem: {
    color: colors.sunset,
  },
});
