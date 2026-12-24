import { MIN_NAP_MINUTES, MAX_NAP_MINUTES } from '@shared/alarmConfig.json';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { fontSizes, settingsSpacing, spacing, colors, fonts } from '@theme';

type Props = { limit: number; onSelect: (minutes: number) => void; onClose: () => void };

export function NapPicker({ limit, onSelect, onClose }: Props) {
  const [custom, setCustom] = useState(false);
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss" />
        <View style={s.panel}>
          <View style={s.header}>
            <MaterialCommunityIcons name="power-sleep" color={colors.lavender} size={26} />
            <Text style={s.title}>Nap duration</Text>
          </View>
          <Text style={s.hint}>Choose a duration to start. Tap the countdown to cancel.</Text>
          <ScrollView contentContainerStyle={s.grid}>
            {(custom
              ? Array.from({ length: limit - MIN_NAP_MINUTES + 1 }, (_, i) => i + MIN_NAP_MINUTES)
              : [MIN_NAP_MINUTES, 15, 20, 25, 30, 45, 60, 90, MAX_NAP_MINUTES].filter(
                  (n) => n >= MIN_NAP_MINUTES && n <= limit,
                )
            ).map((n) => (
              <Pressable
                key={n}
                accessibilityRole="button"
                onPress={() => onSelect(n)}
                style={({ pressed }) => [s.option, pressed && { backgroundColor: colors.accentSoft }]}
              >
                <Text style={s.label}>{n === 120 ? '2 hours' : n === 60 ? '1 hour' : n + ' min'}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={s.footer}>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <Text style={s.label}>Cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setCustom(!custom)} hitSlop={8}>
              <Text style={[s.label, { color: colors.lavender }]}>{custom ? 'Presets' : 'All durations'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    padding: settingsSpacing.screen,
  },
  panel: {
    backgroundColor: colors.settingsCard,
    borderRadius: 24,
    padding: settingsSpacing.screen,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    gap: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: settingsSpacing.row },
  title: { color: colors.textPrimary, fontFamily: fonts.extraBold, fontSize: fontSizes.title },
  hint: { color: colors.textSecondary, fontFamily: fonts.medium, fontSize: fontSizes.label },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    width: '31%',
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.napOption,
  },
  label: { color: colors.textPrimary, fontFamily: fonts.bold, fontSize: fontSizes.button },
  footer: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: settingsSpacing.compact },
});
