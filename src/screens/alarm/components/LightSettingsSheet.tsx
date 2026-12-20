import { useEffect, useState } from 'react';
import { Alert, Modal, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GestureHandlerRootView, ScrollView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from '../../../components/IconButton';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { TextButton } from '../../../components/TextButton';
import Database from '../../../../handlers/Database';
import {
  canScheduleExactAlarms,
  openExactAlarmSettings,
  openFullScreenIntentSettings,
  previewWakeScreen,
} from '../../../lights/alarmModule';
import type { SavedTarget } from '../../../lights/types';
import { BrightnessSlider } from '../../lights/BrightnessSlider';
import { colors, fonts, radii, spacing } from '../../../theme';
import { CityPicker } from './CityPicker';
import { DurationSlider } from './DurationSlider';
import type { HomeCity } from '../homeCity';
import { clampRampDurations } from '../lightSchedule';
import { formatRampDuration, type LightRampSettings } from '../rampSettings';
import type { SleepSchedule } from '../types';

type LightSettingsSheetProps = {
  visible: boolean;
  city: HomeCity | null;
  onCityChange: (city: HomeCity) => void;
  schedule: SleepSchedule;
  ramp: LightRampSettings;
  onChange: (patch: Partial<LightRampSettings>) => void;
  onClose: () => void;
};

export async function requestLightNotificationPermission(): Promise<void> {
  if (Platform.OS !== 'android' || Platform.Version < 33) return;
  await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
}

function targetKind(target: SavedTarget): string {
  if (target.kind === 'elgato') return 'Elgato';
  if (target.kind === 'hue-room') return target.groupKind === 'zone' ? 'Hue zone' : 'Hue room';
  return 'Hue lights';
}

export function LightSettingsSheet({
  visible,
  city,
  onCityChange,
  schedule,
  ramp,
  onChange,
  onClose,
}: LightSettingsSheetProps) {
  const [targets, setTargets] = useState<SavedTarget[]>([]);
  const [exactAlarmsAllowed, setExactAlarmsAllowed] = useState(true);
  const [pickingCity, setPickingCity] = useState(false);
  const effective = clampRampDurations(schedule.bedtime, schedule.wakeUp, ramp.dimDuration, ramp.brightenDuration);

  useEffect(() => {
    if (!visible) {
      setPickingCity(false);
      return;
    }
    let cancelled = false;
    Database.getTargets().then((saved) => {
      if (!cancelled) setTargets(saved);
    });
    void canScheduleExactAlarms().then((allowed) => {
      if (!cancelled) setExactAlarmsAllowed(allowed);
    });
    void requestLightNotificationPermission();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const onPreviewWake = async () => {
    await requestLightNotificationPermission();
    const result = await previewWakeScreen(false);
    if (result === 'needs_permission') {
      Alert.alert(
        'Full-screen alerts',
        'The wake screen needs permission to cover the lock screen.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Allow', onPress: openFullScreenIntentSettings },
        ],
      );
      return;
    }
    if (result === 'needs_exact_alarm') {
      Alert.alert('Exact alarms', 'Allow exact alarms, then try the wake screen again.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Allow', onPress: openExactAlarmSettings },
      ]);
      return;
    }
    Alert.alert('Wake screen', 'Lock the phone after you close this. The alarm screen opens in about 10 seconds.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'OK', onPress: () => void previewWakeScreen(true) },
    ]);
  };

  const toggleTarget = (id: string) => {
    const targetIds = ramp.targetIds.includes(id)
      ? ramp.targetIds.filter((item) => item !== id)
      : [...ramp.targetIds, id];
    onChange({ targetIds });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {
        if (pickingCity) {
          setPickingCity(false);
          return;
        }
        onClose();
      }}
    >
      <GestureHandlerRootView style={styles.fill}>
        <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.fill}>
            <ScreenHeader
              title={pickingCity ? 'Home city' : 'Light schedule'}
              left={
                pickingCity ? (
                  <IconButton
                    accessibilityLabel="Back to light schedule"
                    onPress={() => setPickingCity(false)}
                    renderIcon={(props) => <Ionicons name="chevron-back" {...props} />}
                  />
                ) : undefined
              }
              right={
                <IconButton
                  accessibilityLabel="Close settings"
                  onPress={onClose}
                  renderIcon={(props) => <Ionicons name="close" {...props} />}
                />
              }
            />
            {pickingCity ? (
              <CityPicker
                selected={city}
                onSelect={(next) => {
                  onCityChange(next);
                  setPickingCity(false);
                }}
              />
            ) : (
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.sectionBlock}>
                <Text style={styles.section}>Home city</Text>
                <Text style={styles.detail}>Sunrise and sunset on the dial use this city.</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={city ? `Home city ${city.name}, ${city.country}` : 'Choose a city'}
                  onPress={() => setPickingCity(true)}
                  style={styles.lightRow}
                >
                  <View style={styles.lightCopy}>
                    <Text style={styles.lightName}>{city ? `${city.name}, ${city.country}` : 'Choose a city'}</Text>
                    <Text style={styles.lightKind}>Sunrise and sunset</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                </Pressable>
              </View>

              <Text style={styles.intro}>
                The Alarm button turns both fades on and off. The Light button switches the bulbs on and off
                without cancelling the morning fade.
              </Text>

              {Platform.OS === 'android' && !exactAlarmsAllowed ? (
                <View style={styles.banner}>
                  <Text style={styles.bannerText}>
                    Android needs permission to start the fades at an exact time.
                  </Text>
                  <TextButton title="Allow exact alarms" onPress={openExactAlarmSettings} />
                </View>
              ) : null}

              {Platform.OS === 'android' ? (
                <View style={styles.banner}>
                  <Text style={styles.section}>Wake screen test</Text>
                  <Text style={styles.bannerText}>
                    Temporary. After you confirm, lock the phone. The alarm screen opens in about 10 seconds.
                    Drag the bar all the way across to close it.
                  </Text>
                  <TextButton title="Show wake screen" onPress={() => void onPreviewWake()} />
                </View>
              ) : null}

              <FadeSection
                title="Evening"
                detail="Dims before bedtime, then stops so you can turn the lights off yourself."
                duration={ramp.dimDuration}
                effectiveDuration={effective.dimDuration}
                shortenedLabel="This evening fade runs for"
                start={ramp.dimStartBrightness}
                end={ramp.dimEndBrightness}
                onDuration={(dimDuration) => onChange({ dimDuration })}
                onStart={(dimStartBrightness) => onChange({ dimStartBrightness })}
                onEnd={(dimEndBrightness) => onChange({ dimEndBrightness })}
              />

              <FadeSection
                title="Morning"
                detail="Brightens before wake-up and leaves the lights on at the end level."
                duration={ramp.brightenDuration}
                effectiveDuration={effective.brightenDuration}
                shortenedLabel="This morning fade runs for"
                start={ramp.brightenStartBrightness}
                end={ramp.brightenEndBrightness}
                onDuration={(brightenDuration) => onChange({ brightenDuration })}
                onStart={(brightenStartBrightness) => onChange({ brightenStartBrightness })}
                onEnd={(brightenEndBrightness) => onChange({ brightenEndBrightness })}
              />

              <Text style={styles.section}>Lights</Text>
              <Text style={styles.detail}>Only the lights you check follow the schedule.</Text>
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
            )}
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

type FadeSectionProps = {
  title: string;
  detail: string;
  duration: number;
  effectiveDuration: number;
  shortenedLabel: string;
  start: number;
  end: number;
  onDuration: (minutes: number) => void;
  onStart: (brightness: number) => void;
  onEnd: (brightness: number) => void;
};

function FadeSection({
  title,
  detail,
  duration,
  effectiveDuration,
  shortenedLabel,
  start,
  end,
  onDuration,
  onStart,
  onEnd,
}: FadeSectionProps) {
  return (
    <View style={styles.sectionBlock}>
      <Text style={styles.section}>{title}</Text>
      <Text style={styles.detail}>{detail}</Text>
      <DurationSlider
        label="Duration"
        accessibilityLabel={`${title} duration`}
        value={duration}
        onCommit={onDuration}
      />
      {effectiveDuration < duration ? (
        <Text style={styles.note}>
          {shortenedLabel} {formatRampDuration(effectiveDuration)} so it does not overlap the other fade.
        </Text>
      ) : null}
      <BrightnessSlider label="Start brightness" value={start} onCommit={onStart} />
      <BrightnessSlider label="End brightness" value={end} onCommit={onEnd} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  intro: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  banner: {
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  bannerText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  sectionBlock: {
    gap: spacing.md,
  },
  section: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.textPrimary,
  },
  detail: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginTop: -spacing.sm,
  },
  note: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.sunrise,
  },
  empty: {
    fontFamily: fonts.medium,
    fontSize: 14,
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
    gap: 2,
  },
  lightName: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    color: colors.textPrimary,
  },
  lightKind: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
});
