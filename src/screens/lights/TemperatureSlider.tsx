import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { colors, fonts, spacing } from '../../theme';

const KNOB = 22;

type TemperatureSliderProps = {
  /** Current white balance. A missing value sits in the middle until the user chooses one. */
  kelvin: number | null;
  minKelvin: number;
  maxKelvin: number;
  disabled?: boolean;
  onCommit: (kelvin: number) => void;
};

function kelvinFromX(x: number, trackWidth: number, minKelvin: number, maxKelvin: number): number {
  'worklet';
  if (trackWidth <= 0) return minKelvin;
  const fraction = Math.min(1, Math.max(0, x / trackWidth));
  const kelvin = minKelvin + fraction * (maxKelvin - minKelvin);
  const snapped = Math.round(kelvin / 50) * 50;
  return Math.max(minKelvin, Math.min(maxKelvin, snapped));
}

function fractionFor(kelvin: number, minKelvin: number, maxKelvin: number): number {
  'worklet';
  if (maxKelvin <= minKelvin) return 0;
  return Math.min(1, Math.max(0, (kelvin - minKelvin) / (maxKelvin - minKelvin)));
}

/** Warm on the left, cool daylight on the right. The light updates when the gesture ends. */
export function TemperatureSlider({ kelvin, minKelvin, maxKelvin, disabled = false, onCommit }: TemperatureSliderProps) {
  const fallback = Math.round((minKelvin + maxKelvin) / 2 / 50) * 50;
  const current = kelvin ?? fallback;
  const width = useSharedValue(1);
  const fraction = useSharedValue(fractionFor(current, minKelvin, maxKelvin));
  const startValue = useSharedValue(current);
  const latest = useSharedValue(current);
  const isDragging = useSharedValue(false);
  const [shown, setShown] = useState(current);
  const [dragging, setDragging] = useState(false);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  const commit = useCallback((next: number) => {
    onCommitRef.current(next);
  }, []);

  useEffect(() => {
    if (isDragging.value) return;
    const next = kelvin ?? fallback;
    fraction.value = fractionFor(next, minKelvin, maxKelvin);
    latest.value = next;
    setShown(next);
  }, [fallback, fraction, isDragging, kelvin, latest, maxKelvin, minKelvin]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(0)
        .onBegin((event) => {
          isDragging.value = true;
          runOnJS(setDragging)(true);
          startValue.value = latest.value;
          const next = kelvinFromX(event.x, width.value, minKelvin, maxKelvin);
          latest.value = next;
          fraction.value = fractionFor(next, minKelvin, maxKelvin);
          runOnJS(setShown)(next);
        })
        .onUpdate((event) => {
          const next = kelvinFromX(event.x, width.value, minKelvin, maxKelvin);
          latest.value = next;
          fraction.value = fractionFor(next, minKelvin, maxKelvin);
          runOnJS(setShown)(next);
        })
        .onFinalize(() => {
          const next = latest.value;
          const changed = next !== startValue.value;
          isDragging.value = false;
          runOnJS(setDragging)(false);
          if (changed) runOnJS(commit)(next);
        }),
    [commit, disabled, fraction, isDragging, latest, maxKelvin, minKelvin, startValue, width],
  );

  const knobStyle = useAnimatedStyle(() => {
    const center = width.value * fraction.value;
    const x = Math.min(Math.max(center, KNOB / 2), Math.max(KNOB / 2, width.value - KNOB / 2));
    return { transform: [{ translateX: x - KNOB / 2 }] };
  });

  const step = (delta: number) => {
    if (disabled) return;
    const next = Math.max(minKelvin, Math.min(maxKelvin, shown + delta));
    onCommit(next);
  };

  return (
    <View style={[styles.wrap, disabled && styles.disabled]}>
      <View style={styles.caption}>
        <Text style={styles.captionLabel}>Temperature</Text>
        <Text style={styles.captionValue}>{kelvin == null && !dragging ? '—' : `${shown} K`}</Text>
      </View>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          accessibilityRole="adjustable"
          accessibilityLabel="Color temperature"
          accessibilityState={{ disabled }}
          accessibilityValue={{ min: minKelvin, max: maxKelvin, now: shown, text: `${shown} kelvin` }}
          accessibilityActions={[
            { name: 'increment', label: 'Cooler' },
            { name: 'decrement', label: 'Warmer' },
          ]}
          onAccessibilityAction={(event) => {
            step(event.nativeEvent.actionName === 'increment' ? 100 : -100);
          }}
          onLayout={(event) => {
            width.value = event.nativeEvent.layout.width;
          }}
          style={styles.slider}
        >
          <LinearGradient
            colors={['#FF8A3D', '#FFD7A8', '#F7F4FF', '#8EB4FF']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.track}
          />
          <Animated.View style={[styles.knob, knobStyle]} />
        </View>
      </GestureDetector>
      <View style={styles.ends}>
        <Text style={styles.endLabel}>Warm</Text>
        <Text style={styles.endLabel}>Cool</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  disabled: {
    opacity: 0.4,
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
    height: 8,
    borderRadius: 4,
  },
  knob: {
    position: 'absolute',
    top: (32 - KNOB) / 2,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  endLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
});
