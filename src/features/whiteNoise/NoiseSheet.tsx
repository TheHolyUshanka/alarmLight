import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RangeSlider } from '@shared/components/RangeSlider';
import { fontSizes, settingsSpacing, spacing, colors, fonts } from '@theme';
import { noiseDuration, noiseDurations, type NoiseSettings, type NoiseSound } from './noiseSettings';

const sounds = [
  ['Rain', 'weather-pouring', colors.noiseIcon],
  ['Ocean', 'waves', colors.ocean],
  ['Wind', 'weather-windy', colors.wind],
  ['White noise', 'waveform', colors.noiseIcon],
] as const;

type Props = {
  noise: NoiseSettings;
  onSave: (next: NoiseSettings) => void;
  onClose: () => void;
};

export function NoiseSheet({ noise, onSave, onClose }: Props) {
  const [sound, setSound] = useState<NoiseSound>(noise.sound);
  const [minutes, setMinutes] = useState(noise.minutes);
  const [volume, setVolume] = useState(noise.volume);
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.overlay, { paddingTop: insets.top }]} accessibilityViewIsModal>
      <Pressable
        accessibilityLabel="Dismiss without saving"
        accessibilityRole="button"
        style={StyleSheet.absoluteFill}
        onPress={onClose}
      />
      <View style={s.sheet}>
        <View style={s.handle} />
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: settingsSpacing.panel,
            paddingBottom: settingsSpacing.panel + insets.bottom,
          }}
        >
          <View style={s.header}>
            <Text style={s.title}>White Noise</Text>
            <View style={s.wave}>
              {[6, 12, 8, 19, 13, 27, 16, 29, 17, 23, 10, 14, 8, 12, 9, 14, 16, 23, 21].map((height, i) => (
                <View key={i} style={{ width: 2, height, borderRadius: 2, backgroundColor: colors.lavender }} />
              ))}
            </View>
          </View>
          <Text style={s.label}>Sound</Text>
          <View style={s.grid}>
            {sounds.map(([name, icon, color]) => (
              <Pressable
                key={name}
                accessibilityRole="radio"
                accessibilityState={{ checked: name === sound }}
                onPress={() => setSound(name)}
                style={[s.choice, s.tile, sound === name && s.selected]}
              >
                <Icon name={icon} size={22} color={color} />
                <Text style={[s.label, { flex: 1 }]}>{name}</Text>
                {sound === name && <Icon name="check-circle" size={21} color={colors.lavender} />}
              </Pressable>
            ))}
          </View>
          <RangeSlider label="Volume" value={volume} minimum={0} tint={colors.lavender} onCommit={setVolume} />
          <Text style={[s.label, { marginTop: 21 }]}>Duration</Text>
          <View style={s.durations}>
            {noiseDurations.map((n) => (
              <Pressable
                key={n}
                accessibilityRole="radio"
                accessibilityState={{ checked: n === minutes }}
                style={[s.choice, { flex: 1 }, minutes === n && s.selected]}
                onPress={() => setMinutes(n)}
              >
                <Text style={s.option}>{noiseDuration(n)}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable accessibilityRole="button" style={s.done} onPress={() => onSave({ sound, minutes, volume })}>
            <Text style={[s.label, { color: colors.settingsBackground, fontSize: fontSizes.body }]}>Done</Text>
          </Pressable>
        </ScrollView>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.sheetBackdrop, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '100%',
    backgroundColor: colors.sheet,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    borderColor: colors.sheetBorder,
  },
  handle: {
    width: 42,
    height: 4,
    backgroundColor: colors.sheetHandle,
    borderRadius: 2,
    alignSelf: 'center',
    marginVertical: 13,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 14,
    marginBottom: settingsSpacing.large,
  },
  title: { color: colors.sheetText, fontFamily: fonts.extraBold, fontSize: fontSizes.sheetTitle },
  wave: { flexDirection: 'row', gap: spacing.xxs, alignItems: 'center' },
  label: { color: colors.sheetText, fontFamily: fonts.extraBold, fontSize: fontSizes.button },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: settingsSpacing.row,
    marginTop: spacing.md,
    marginBottom: settingsSpacing.large,
  },
  choice: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderRadius: 15,
    backgroundColor: colors.sheetOption,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  tile: {
    flexDirection: 'row',
    flexBasis: '45%',
    flexGrow: 1,
    minHeight: 76,
    paddingHorizontal: settingsSpacing.label,
    gap: spacing.sm,
  },
  selected: { backgroundColor: colors.selectedOption, borderColor: colors.lavender },
  durations: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  option: {
    color: colors.optionText,
    fontSize: fontSizes.label,
    fontFamily: fonts.extraBold,
    textAlign: 'center',
  },
  done: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    borderRadius: 18,
    marginTop: settingsSpacing.large,
    backgroundColor: colors.lavender,
  },
});
