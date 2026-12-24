import { useAlarmSettings } from './useAlarmSettings';
import { AlarmTestButton } from './AlarmTestButton';
import { Modal, Pressable, StyleSheet, ScrollView, Text, View } from 'react-native';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TonePicker } from './TonePicker';
import { FadeCard } from './FadeCard';
import { NoiseSheet } from '@features/whiteNoise/NoiseSheet';
import { noiseDuration, type NoiseSettings } from '@features/whiteNoise/noiseSettings';
import type { SavedTarget } from '@features/lights/types';
import { RangeSlider } from '@shared/components/RangeSlider';
import { previewAlarm } from '@native/alarmPreview';
import { fontSizes, settingsSpacing, colors, fonts, radii, spacing } from '@theme';
import { CityPicker } from './CityPicker';
import type { HomeCity } from '@features/alarm/homeCity';
import type { LightRampSettings } from '@features/alarm/rampSettings';
import type { SleepSchedule } from '@features/alarm/types';

type AlarmSettingsScreenProps = {
  visible: boolean;
  noise: NoiseSettings;
  onNoiseChange: (noise: NoiseSettings) => void;
  city: HomeCity | null;
  onCityChange: (city: HomeCity) => void;
  schedule: SleepSchedule;
  ramp: LightRampSettings;
  onChange: (patch: Partial<LightRampSettings>) => void;
  onClose: () => void;
};

function targetKind(target: SavedTarget): string {
  if (target.kind === 'elgato') return 'Elgato';
  if (target.kind === 'hue-room') return target.groupKind === 'zone' ? 'Hue zone' : 'Hue room';
  return 'Hue lights';
}

export function AlarmSettingsScreen({
  visible,
  noise,
  onNoiseChange,
  city,
  onCityChange,
  schedule,
  ramp,
  onChange,
  onClose,
}: AlarmSettingsScreenProps) {
  const { targets, page, setPage, back, overlay, selectedCount, toggleTarget } = useAlarmSettings(
    visible,
    onClose,
    ramp,
    onChange,
  );

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={back}>
      <GestureHandlerRootView style={styles.fill}>
        <SafeAreaView
          style={styles.fill}
          pointerEvents={overlay ? 'none' : 'auto'}
          accessibilityElementsHidden={overlay}
          importantForAccessibility={overlay ? 'no-hide-descendants' : 'auto'}
        >
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={styles.back}>
              <Feather name="arrow-left" size={26} color={colors.textPrimary} />
            </Pressable>
            <Text accessibilityRole="header" style={styles.title}>
              {page === 'city' ? 'Homecity' : page === 'lights' ? 'Lights' : 'Alarm settings'}
            </Text>
            <View style={{ width: 68 }}>
              {visible && page !== 'city' && page !== 'lights' && <AlarmTestButton volume={ramp.alarmVolume} />}
            </View>
          </View>
          {page === 'city' ? (
            <CityPicker
              selected={city}
              onSelect={(next) => {
                onCityChange(next);
                back();
              }}
            />
          ) : page === 'lights' ? (
            <ScrollView contentContainerStyle={styles.content}>
              <Text style={styles.detail}>Only selected lights follow the schedule.</Text>
              {targets.length === 0 ? (
                <Text style={styles.empty}>Add lights on the Lights tab, then choose them here.</Text>
              ) : (
                targets.map((target) => {
                  const selected = ramp.targetIds.includes(target.id);
                  return (
                    <Pressable
                      key={target.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={target.name}
                      onPress={() => toggleTarget(target.id)}
                      style={[styles.lightRow, selected && styles.lightRowSelected]}
                    >
                      <View style={styles.lightCopy}>
                        <Text style={styles.lightName}>{target.name}</Text>
                        <Text style={styles.lightKind}>{targetKind(target)}</Text>
                      </View>
                      <Ionicons
                        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={selected ? colors.accent : colors.textMuted}
                      />
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.content}>
              <View
                style={[
                  styles.card,
                  { paddingTop: settingsSpacing.card, paddingBottom: spacing.md, gap: spacing.md },
                ]}
              >
                <View style={styles.soundRow}>
                  <View style={styles.music}>
                    <Feather name="music" size={19} color={colors.musicIcon} />
                  </View>
                  <View style={styles.lightCopy}>
                    <Text style={styles.section}>Alarm Sound</Text>
                    <Text style={styles.detail} numberOfLines={1}>
                      {ramp.alarmTone.title}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Change alarm sound"
                    style={styles.change}
                    onPress={() => setPage('sound')}
                  >
                    <Text style={styles.changeText}>Change</Text>
                  </Pressable>
                </View>
                <RangeSlider
                  inline
                  label="Alarm volume"
                  minimum={0}
                  tint={colors.lavender}
                  value={ramp.alarmVolume}
                  onPreview={(volume) => previewAlarm(volume, ramp.alarmTone.id)}
                  onCommit={(alarmVolume) => onChange({ alarmVolume })}
                />
              </View>
              <FadeCard ramp={ramp} schedule={schedule} onChange={onChange} />
              <View style={styles.card}>
                <SettingsRow
                  name="Lights"
                  icon="lightbulb-outline"
                  summary={selectedCount + ' selected'}
                  onPress={() => setPage('lights')}
                />
                <SettingsRow
                  name="White Noise"
                  icon="waveform"
                  summary={`${noise.sound} · ${noise.volume}% · ${noiseDuration(noise.minutes)}`}
                  onPress={() => setPage('noise')}
                />
                <SettingsRow
                  name="Homecity"
                  icon="map-marker-outline"
                  summary={city?.name ?? 'Choose city'}
                  onPress={() => setPage('city')}
                  last
                />
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
        {page === 'noise' && (
          <NoiseSheet
            noise={noise}
            onClose={back}
            onSave={(next) => {
              onNoiseChange(next);
              back();
            }}
          />
        )}
        {page === 'sound' && (
          <TonePicker
            tone={ramp.alarmTone}
            volume={ramp.alarmVolume}
            onClose={back}
            onSelect={(alarmTone) => {
              onChange({ alarmTone });
              back();
            }}
          />
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

function SettingsRow({
  name,
  icon,
  summary,
  onPress,
  last,
}: {
  name: string;
  icon: 'lightbulb-outline' | 'waveform' | 'map-marker-outline';
  summary: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.row, !last && styles.divider]}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.lavender} />
      <Text style={styles.rowTitle}>{name}</Text>
      <Text style={[styles.detail, { flex: 1, textAlign: 'right' }]}>{summary}</Text>
      <Feather name="chevron-right" size={19} color={colors.chevron} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.settingsBackground },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: settingsSpacing.screen, minHeight: 61 },
  title: {
    flex: 1,
    fontFamily: fonts.extraBold,
    fontSize: fontSizes.title,
    textAlign: 'center',
    color: colors.textPrimary,
  },
  back: { width: 68, height: 48, justifyContent: 'center' },
  content: {
    paddingHorizontal: settingsSpacing.screen,
    paddingTop: spacing.xs,
    paddingBottom: settingsSpacing.bottom,
    gap: settingsSpacing.card,
  },
  card: { backgroundColor: colors.settingsCard, borderRadius: 21, paddingHorizontal: settingsSpacing.card },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  music: {
    width: 36,
    height: 36,
    backgroundColor: colors.musicTile,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  change: {
    backgroundColor: colors.selectedOption,
    borderRadius: 22,
    minHeight: 39,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  changeText: { color: colors.changeLabel, fontSize: fontSizes.label, fontFamily: fonts.extraBold },
  section: { fontFamily: fonts.extraBold, fontSize: fontSizes.section, color: colors.textPrimary },
  detail: { fontFamily: fonts.medium, fontSize: fontSizes.detail, color: colors.settingsSecondary },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 68, gap: settingsSpacing.row },
  rowTitle: {
    fontFamily: fonts.extraBold,
    fontSize: fontSizes.body,
    color: colors.textPrimary,
    marginLeft: settingsSpacing.icon,
  },
  divider: { borderBottomWidth: 1, borderColor: colors.settingsDivider },
  empty: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.label,
    lineHeight: 20,
    color: colors.textMuted,
  },
  lightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lightRowSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  lightCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  lightName: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.body,
    color: colors.textPrimary,
  },
  lightKind: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.detail,
    color: colors.textSecondary,
  },
});
