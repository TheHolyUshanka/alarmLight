import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { colors, fonts, spacing } from '../../../theme';
import {
  formatRampDuration,
  MAX_RAMP_MINUTES,
  MIN_RAMP_MINUTES,
  RAMP_STEP_MINUTES,
  stepRampDuration,
} from '../rampSettings';

const KNOB = 22;

type DurationSliderProps = {
  value: number;
  label?: string;
  accessibilityLabel?: string;
  onCommit: (minutes: number) => void;
};

function minutesFromX(x: number, trackWidth: number, min: number, max: number, step: number): number {
  'worklet';
  if (trackWidth <= 0) return min;
  const fraction = Math.min(1, Math.max(0, x / trackWidth));
  const raw = min + fraction * (max - min);
  const snapped = Math.round(raw / step) * step;
  return Math.max(min, Math.min(max, snapped));
}

function fractionFor(minutes: number, min: number, max: number): number {
  'worklet';
  const span = max - min;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, (minutes - min) / span));
}

/** Drag or tap to choose a fade length. The schedule updates when the gesture ends. */
export function DurationSlider({
  value,
  label = 'Duration',
  accessibilityLabel,
  onCommit,
}: DurationSliderProps) {
  const width = useSharedValue(1);
  const fraction = useSharedValue(fractionFor(value, MIN_RAMP_MINUTES, MAX_RAMP_MINUTES));
  const startValue = useSharedValue(value);
  const latest = useSharedValue(value);
  const isDragging = useSharedValue(false);
  const [shown, setShown] = useState(value);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  const commit = useCallback((minutes: number) => {
    onCommitRef.current(minutes);
  }, []);

  useEffect(() => {
    if (isDragging.value) return;
    fraction.value = fractionFor(value, MIN_RAMP_MINUTES, MAX_RAMP_MINUTES);
    latest.value = value;
    setShown(value);
  }, [fraction, isDragging, latest, value]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin((event) => {
          isDragging.value = true;
          startValue.value = latest.value;
          const next = minutesFromX(
            event.x,
            width.value,
            MIN_RAMP_MINUTES,
            MAX_RAMP_MINUTES,
            RAMP_STEP_MINUTES,
          );
          latest.value = next;
          fraction.value = fractionFor(next, MIN_RAMP_MINUTES, MAX_RAMP_MINUTES);
          runOnJS(setShown)(next);
        })
        .onUpdate((event) => {
          const next = minutesFromX(
            event.x,
            width.value,
            MIN_RAMP_MINUTES,
            MAX_RAMP_MINUTES,
            RAMP_STEP_MINUTES,
          );
          latest.value = next;
          fraction.value = fractionFor(next, MIN_RAMP_MINUTES, MAX_RAMP_MINUTES);
          runOnJS(setShown)(next);
        })
        .onFinalize(() => {
          const next = latest.value;
          const changed = next !== startValue.value;
          isDragging.value = false;
          if (changed) runOnJS(commit)(next);
        }),
    [commit, fraction, isDragging, latest, startValue, width],
  );

  const fillStyle = useAnimatedStyle(() => ({ width: width.value * fraction.value }));
  const knobStyle = useAnimatedStyle(() => {
    const center = width.value * fraction.value;
    const x = Math.min(Math.max(center, KNOB / 2), Math.max(KNOB / 2, width.value - KNOB / 2));
    return { transform: [{ translateX: x - KNOB / 2 }] };
  });

  const step = (direction: -1 | 1) => {
    onCommit(stepRampDuration(value, direction));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.caption}>
        <Text style={styles.captionLabel}>{label}</Text>
        <Text style={styles.captionValue}>{formatRampDuration(shown)}</Text>
      </View>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          accessibilityRole="adjustable"
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityValue={{
            min: MIN_RAMP_MINUTES,
            max: MAX_RAMP_MINUTES,
            now: shown,
            text: formatRampDuration(shown),
          }}
          accessibilityActions={[
            { name: 'increment', label: 'Lengthen' },
            { name: 'decrement', label: 'Shorten' },
          ]}
          onAccessibilityAction={(event) => {
            step(event.nativeEvent.actionName === 'increment' ? 1 : -1);
          }}
          onLayout={(event) => {
            width.value = event.nativeEvent.layout.width;
          }}
          style={styles.slider}
        >
          <View style={styles.track}>
            <Animated.View style={[styles.fill, fillStyle]} />
          </View>
          <Animated.View style={[styles.knob, knobStyle]} />
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  caption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  captionLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  captionValue: {
    fontFamily: fonts.bold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    color: colors.textPrimary,
  },
  slider: {
    height: 32,
    justifyContent: 'center',
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.track,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  knob: {
    position: 'absolute',
    top: (32 - KNOB) / 2,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.textPrimary,
  },
});
