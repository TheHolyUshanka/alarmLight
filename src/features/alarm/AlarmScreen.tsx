import { reportError } from '@shared/errors';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';

import { IconButton } from '@shared/components/IconButton';
import { Screen } from '@shared/components/Screen';
import { ScreenHeader } from '@shared/components/ScreenHeader';
import { requestPlanSync } from './services/syncNativePlan';
import { spacing } from '@theme';
import { requestAlarmNotificationPermission } from './alarmPermissions';
import { AlarmWarning } from './components/AlarmWarning';
import { AlarmSettingsScreen } from '@features/settings/AlarmSettingsScreen';
import { MinutePickerDialog } from './components/MinutePicker';
import { QuickActionBar } from './components/QuickActionBar';
import { SleepDial } from './components/SleepDial';
import { DIAL_OUTER_GROWTH } from './components/SleepDial/dialLayout';
import { SunTimeCard } from './components/SunTimeCard';
import { useHomeCity } from './hooks/useHomeCity';
import { useLightRamp } from './hooks/useLightRamp';
import { useDialEditor } from './hooks/useDialEditor';
import { useSunTimes } from './hooks/useSunTimes';
import { useWhiteNoise } from '@features/whiteNoise/useWhiteNoise';
import { clampRampDurations } from './utils/lightSchedule';
import type { QuickActionId } from './quickActions';
import { SCHEDULE_HANDLE_LABELS } from './types';

const MAX_DIAL_SIZE = Math.round(520 * DIAL_OUTER_GROWTH);

export function AlarmScreen() {
  const {
    schedule,
    scheduleLoaded,
    setHour,
    commitHour,
    minutePicker,
    rememberHandleTime,
    openMinutePicker,
    dismissMinutePicker,
    confirmMinute,
    clampPickerMinute,
  } = useDialEditor();
  const { ramp, loaded: rampLoaded, updateRamp } = useLightRamp();
  const { city, setCity } = useHomeCity();
  const sunTimes = useSunTimes(city);
  const noise = useWhiteNoise(schedule.wakeUp);
  const toggleNoise = noise.toggle;

  const [dialSize, setDialSize] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const durations = useMemo(
    () => clampRampDurations(schedule.bedtime, schedule.wakeUp, ramp.dimDuration, ramp.brightenDuration),
    [ramp.brightenDuration, ramp.dimDuration, schedule.bedtime, schedule.wakeUp],
  );

  // Re-register alarms after a force-stop, when the saved plan is still in storage but AlarmManager was cleared.
  useEffect(() => {
    if (!scheduleLoaded || !rampLoaded) return;
    requestPlanSync();
  }, [rampLoaded, scheduleLoaded]);

  const handleDialAreaLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setDialSize(Math.floor(Math.min(width, height, MAX_DIAL_SIZE)));
  };

  const toggleQuickAction = useCallback(
    (id: QuickActionId) => {
      if (id === 'alarm') {
        if (!rampLoaded) return;
        const enabled = !ramp.enabled;
        updateRamp({ enabled });
        if (enabled)
          void requestAlarmNotificationPermission().catch(() =>
            reportError('alarm', 'Check notification permissions in Android settings.'),
          );
        return;
      }
      if (id === 'light') {
        if (rampLoaded) updateRamp({ lightsEnabled: !ramp.lightsEnabled });
        return;
      }
      if (id === 'whiteNoise') return toggleNoise();
    },
    [ramp.enabled, ramp.lightsEnabled, rampLoaded, updateRamp, toggleNoise],
  );

  const openCalendar = () => {};
  const openSettings = () => {
    if (rampLoaded && scheduleLoaded) setSettingsOpen(true);
  };

  return (
    <Screen>
      <ScreenHeader
        title="Alarm"
        left={
          <IconButton
            accessibilityLabel="Open calendar"
            onPress={openCalendar}
            renderIcon={(props) => <Feather name="calendar" {...props} />}
          />
        }
        right={
          <IconButton
            accessibilityLabel="Open settings"
            onPress={openSettings}
            renderIcon={(props) => <Ionicons name="options-outline" {...props} />}
          />
        }
      />

      <AlarmWarning enabled={ramp.enabled && rampLoaded} volume={ramp.alarmVolume} />
      <View style={styles.sunRow}>
        <SunTimeCard variant="sunset" time={sunTimes.sunset} />
        <SunTimeCard variant="sunrise" time={sunTimes.sunrise} />
      </View>

      <View style={styles.dialArea} onLayout={handleDialAreaLayout}>
        {scheduleLoaded && dialSize > 0 && (
          <SleepDial
            size={dialSize}
            schedule={schedule}
            dimDuration={ramp.lightsEnabled ? durations.dimDuration : 0}
            brightenDuration={ramp.lightsEnabled ? durations.brightenDuration : 0}
            sunTimes={sunTimes}
            onHandleGestureStart={rememberHandleTime}
            onHandleHourChange={setHour}
            onCommitHour={commitHour}
            onHandleRelease={openMinutePicker}
            onTimePress={openMinutePicker}
          />
        )}
      </View>

      <QuickActionBar
        states={{ alarm: ramp.enabled, light: ramp.lightsEnabled, whiteNoise: noise.playing }}
        schedule={schedule}
        volume={ramp.alarmVolume}
        ready={scheduleLoaded && rampLoaded}
        onToggle={toggleQuickAction}
      />

      <MinutePickerDialog
        visible={minutePicker.visible}
        title={SCHEDULE_HANDLE_LABELS[minutePicker.handle]}
        time={schedule[minutePicker.handle]}
        clampMinute={clampPickerMinute}
        onConfirm={confirmMinute}
        onDismiss={dismissMinutePicker}
      />

      <AlarmSettingsScreen
        visible={settingsOpen}
        noise={noise.settings}
        onNoiseChange={noise.save}
        city={city}
        onCityChange={setCity}
        schedule={schedule}
        ramp={ramp}
        onChange={updateRamp}
        onClose={() => setSettingsOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sunRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  dialArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
