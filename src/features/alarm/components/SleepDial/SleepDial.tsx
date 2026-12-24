import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import Svg from 'react-native-svg';

import { getHour, HOURS_PER_DAY } from '@shared/utils/time';
import type { ScheduleHandle, SleepSchedule, SunTimes } from '@features/alarm/types';
import { DialCenter } from './DialCenter';
import { DialHandle } from './DialHandle';
import { DialTrack } from './DialTrack';
import { getDialLayout } from './dialLayout';
import { HourDots } from './HourDots';
import { HourLabels } from './HourLabels';
import { DimStartKnob, LightArc } from './LightArc';
import { SunMarkers } from './SunMarkers';
import { useHandleDragGesture } from './useHandleDragGesture';

type SleepDialProps = {
  size: number;
  schedule: SleepSchedule;
  /** Evening fade length in minutes, already clamped so it fits before bedtime. */
  dimDuration: number;
  /** Morning fade length in minutes, already clamped so it fits before wake-up. */
  brightenDuration: number;
  sunTimes: SunTimes;
  onHandleGestureStart: (handle: ScheduleHandle) => void;
  onHandleHourChange: (handle: ScheduleHandle, hour: number) => void;
  onCommitHour: (handle: ScheduleHandle, hour: number) => void;
  onHandleRelease: (handle: ScheduleHandle) => void;
  onTimePress: (handle: ScheduleHandle) => void;
};

export const SleepDial = memo(function SleepDial({
  size,
  schedule,
  dimDuration,
  brightenDuration,
  sunTimes,
  onHandleGestureStart,
  onHandleHourChange,
  onCommitHour,
  onHandleRelease,
  onTimePress,
}: SleepDialProps) {
  const layout = useMemo(() => getDialLayout(size), [size]);
  // Shared values so the arc worklets follow a settings change without rebuilding the drag gesture.
  const dimMinutes = useSharedValue(dimDuration);
  const brightenMinutes = useSharedValue(brightenDuration);
  useEffect(() => {
    dimMinutes.value = dimDuration;
    brightenMinutes.value = brightenDuration;
  }, [brightenDuration, brightenMinutes, dimDuration, dimMinutes]);
  const { gesture, activeHandle, handleTimes } = useHandleDragGesture({
    layout,
    schedule,
    onGestureStart: onHandleGestureStart,
    onHourChange: onHandleHourChange,
    onRelease: onHandleRelease,
  });

  const stepHandleHour = (handle: ScheduleHandle, hourDelta: number) => {
    onCommitHour(handle, (getHour(schedule[handle]) + hourDelta + HOURS_PER_DAY) % HOURS_PER_DAY);
  };

  return (
    <View style={{ width: size, height: size }}>
      <GestureDetector gesture={gesture}>
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          {/* The SVG must not take touches: on Android it swallows them, so the handles never see a drag. */}
          <Svg width={size} height={size} pointerEvents="none">
            <DialTrack layout={layout} />
            <LightArc
              layout={layout}
              handleTimes={handleTimes}
              dimDuration={dimMinutes}
              brightenDuration={brightenMinutes}
            />
            <HourDots
              layout={layout}
              handleTimes={handleTimes}
              dimDuration={dimMinutes}
              brightenDuration={brightenMinutes}
            />
            <DimStartKnob
              layout={layout}
              handleTimes={handleTimes}
              dimDuration={dimMinutes}
              brightenDuration={brightenMinutes}
            />
            <SunMarkers layout={layout} sunTimes={sunTimes} />
          </Svg>
          <HourLabels layout={layout} />
          <DialHandle
            layout={layout}
            handle="bedtime"
            time={schedule.bedtime}
            icon="moon"
            activeHandle={activeHandle}
            handleTimes={handleTimes}
            onAccessibilityStep={stepHandleHour}
          />
          <DialHandle
            layout={layout}
            handle="wakeUp"
            time={schedule.wakeUp}
            icon="bell"
            activeHandle={activeHandle}
            handleTimes={handleTimes}
            onAccessibilityStep={stepHandleHour}
          />
        </View>
      </GestureDetector>
      <DialCenter layout={layout} schedule={schedule} handleTimes={handleTimes} onTimePress={onTimePress} />
    </View>
  );
});
