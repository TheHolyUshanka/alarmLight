import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';

import { IconButton } from '../../components/IconButton';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { syncNativePlan } from '../../lights/syncNativePlan';
import { spacing } from '../../theme';
import { getHour, type MinutesOfDay } from '../../utils/time';
import { LightSettingsSheet, requestLightNotificationPermission } from './components/LightSettingsSheet';
import { MinutePickerDialog } from './components/MinutePicker';
import { QuickActionBar } from './components/QuickActionBar';
import { SleepDial } from './components/SleepDial';
import { DIAL_OUTER_GROWTH } from './components/SleepDial/dialLayout';
import { SunTimeCard } from './components/SunTimeCard';
import { useAlarmLights } from './hooks/useAlarmLights';
import { useHomeCity } from './hooks/useHomeCity';
import { useLightRamp } from './hooks/useLightRamp';
import { useSleepSchedule } from './hooks/useSleepSchedule';
import { useSunTimes } from './hooks/useSunTimes';
import { clampRampDurations } from './lightSchedule';
import { DEFAULT_QUICK_ACTION_STATES, type QuickActionId } from './quickActions';
import { nearestValidMinute } from './sleepLimits';
import { SCHEDULE_HANDLE_LABELS, type ScheduleHandle } from './types';

const MAX_DIAL_SIZE = Math.round(520 * DIAL_OUTER_GROWTH);

type MinutePickerState = {
  handle: ScheduleHandle;
  visible: boolean;
};

export function AlarmScreen() {
  const { schedule, loaded: scheduleLoaded, setHour, commitHour, commitMinute, revertHandle } = useSleepSchedule();
  const { ramp, loaded: rampLoaded, updateRamp } = useLightRamp();
  const focused = useIsFocused();
  const { lightsOn, toggleLights } = useAlarmLights(ramp.targetIds, schedule, ramp, focused && rampLoaded);
  const { city, setCity } = useHomeCity();
  const sunTimes = useSunTimes(city);
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;
  // Time each handle had when its drag started, so Dismiss can put it back.
  const timeBeforeEdit = useRef<Partial<Record<ScheduleHandle, MinutesOfDay>>>({});

  const [dialSize, setDialSize] = useState(0);
  const [quickActionStates, setQuickActionStates] = useState(DEFAULT_QUICK_ACTION_STATES);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // `handle` is kept while closing so the dialog's content doesn't change during its exit animation.
  const [minutePicker, setMinutePicker] = useState<MinutePickerState>({ handle: 'bedtime', visible: false });

  const durations = useMemo(
    () => clampRampDurations(schedule.bedtime, schedule.wakeUp, ramp.dimDuration, ramp.brightenDuration),
    [ramp.brightenDuration, ramp.dimDuration, schedule.bedtime, schedule.wakeUp],
  );

  // Re-register alarms after a force-stop, when the saved plan is still in storage but AlarmManager was cleared.
  useEffect(() => {
    if (!scheduleLoaded || !rampLoaded) return;
    void syncNativePlan();
  }, [rampLoaded, scheduleLoaded]);

  const handleDialAreaLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setDialSize(Math.floor(Math.min(width, height, MAX_DIAL_SIZE)));
  };

  const rememberHandleTime = useCallback((handle: ScheduleHandle) => {
    timeBeforeEdit.current[handle] = scheduleRef.current[handle];
  }, []);

  const openMinutePicker = useCallback((handle: ScheduleHandle) => {
    setMinutePicker({ handle, visible: true });
  }, []);

  const closeMinutePicker = useCallback(() => {
    setMinutePicker((previous) => ({ ...previous, visible: false }));
  }, []);

  const dismissMinutePicker = () => {
    const previousTime = timeBeforeEdit.current[minutePicker.handle];
    if (previousTime !== undefined) revertHandle(minutePicker.handle, previousTime);
    delete timeBeforeEdit.current[minutePicker.handle];
    closeMinutePicker();
  };

  const confirmMinute = (minute: number) => {
    delete timeBeforeEdit.current[minutePicker.handle];
    commitMinute(minutePicker.handle, minute);
    closeMinutePicker();
  };

  const clampPickerMinute = useCallback(
    (minute: number) => {
      const { handle } = minutePicker;
      return nearestValidMinute(schedule, handle, getHour(schedule[handle]), minute);
    },
    [minutePicker, schedule],
  );

  const toggleQuickAction = useCallback(
    (id: QuickActionId) => {
      if (id === 'alarm') {
        const enabled = !ramp.enabled;
        updateRamp({ enabled });
        if (enabled) void requestLightNotificationPermission();
        return;
      }
      if (id === 'light') {
        void toggleLights();
        return;
      }
      setQuickActionStates((previous) => ({ ...previous, [id]: !previous[id] }));
    },
    [ramp.enabled, toggleLights, updateRamp],
  );

  const openCalendar = () => {};
  const openSettings = () => setSettingsOpen(true);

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

      <View style={styles.sunRow}>
        <SunTimeCard variant="sunset" time={sunTimes.sunset} />
        <SunTimeCard variant="sunrise" time={sunTimes.sunrise} />
      </View>

      <View style={styles.dialArea} onLayout={handleDialAreaLayout}>
        {scheduleLoaded && dialSize > 0 && (
          <SleepDial
            size={dialSize}
            schedule={schedule}
            dimDuration={durations.dimDuration}
            brightenDuration={durations.brightenDuration}
            sunTimes={sunTimes}
            onHandleGestureStart={rememberHandleTime}
            onHandleHourChange={setHour}
            onCommitHour={commitHour}
            onHandleRelease={openMinutePicker}
            onTimePress={openMinutePicker}
          />
        )}
      </View>

      <QuickActionBar states={{ ...quickActionStates, alarm: ramp.enabled, light: lightsOn }} onToggle={toggleQuickAction} />

      <MinutePickerDialog
        visible={minutePicker.visible}
        title={SCHEDULE_HANDLE_LABELS[minutePicker.handle]}
        time={schedule[minutePicker.handle]}
        clampMinute={clampPickerMinute}
        onConfirm={confirmMinute}
        onDismiss={dismissMinutePicker}
      />

      <LightSettingsSheet
        visible={settingsOpen}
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
