import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { colors, fonts, spacing } from '../../theme';

const KNOB = 22;

type BrightnessSliderProps = {
  value: number;
  label?: string;
  disabled?: boolean;
  onCommit: (brightness: number) => void;
};

function percentFromX(x: number, trackWidth: number): number {
  'worklet';
  if (trackWidth <= 0) return 1;
  const fraction = Math.min(1, Math.max(0, x / trackWidth));
  return Math.max(1, Math.min(100, Math.round(fraction * 100)));
}

/** Drag or tap to choose a brightness from 1 to 100. The light is updated when the gesture ends. */
export function BrightnessSlider({ value, label = 'Brightness', disabled = false, onCommit }: BrightnessSliderProps) {
  const width = useSharedValue(1);
  const fraction = useSharedValue(value / 100);
  const startValue = useSharedValue(value);
  const latest = useSharedValue(value);
  const isDragging = useSharedValue(false);
  const [shown, setShown] = useState(value);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  const commit = useCallback((percent: number) => {
    onCommitRef.current(percent);
  }, []);

  useEffect(() => {
    if (isDragging.value) return;
    fraction.value = value / 100;
    latest.value = value;
    setShown(value);
  }, [fraction, isDragging, latest, value]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(0)
        .onBegin((event) => {
          isDragging.value = true;
          startValue.value = latest.value;
          const next = percentFromX(event.x, width.value);
          latest.value = next;
          fraction.value = next / 100;
          runOnJS(setShown)(next);
        })
        .onUpdate((event) => {
          const next = percentFromX(event.x, width.value);
          latest.value = next;
          fraction.value = next / 100;
          runOnJS(setShown)(next);
        })
        .onFinalize(() => {
          const next = latest.value;
          const changed = next !== startValue.value;
          isDragging.value = false;
          if (changed) runOnJS(commit)(next);
        }),
    [commit, disabled, fraction, isDragging, latest, startValue, width],
  );

  const fillStyle = useAnimatedStyle(() => ({ width: width.value * fraction.value }));
  const knobStyle = useAnimatedStyle(() => {
    const center = width.value * fraction.value;
    const x = Math.min(Math.max(center, KNOB / 2), Math.max(KNOB / 2, width.value - KNOB / 2));
    return { transform: [{ translateX: x - KNOB / 2 }] };
  });

  const step = (delta: number) => {
    if (disabled) return;
    onCommit(Math.max(1, Math.min(100, value + delta)));
  };

  return (
    <View style={[styles.wrap, disabled && styles.disabled]}>
      <View style={styles.caption}>
        <Text style={styles.captionLabel}>{label}</Text>
        <Text style={styles.captionValue}>{shown}%</Text>
      </View>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityState={{ disabled }}
          accessibilityValue={{ min: 1, max: 100, now: shown, text: `${shown}%` }}
          accessibilityActions={[
            { name: 'increment', label: 'Increase brightness' },
            { name: 'decrement', label: 'Decrease brightness' },
          ]}
          onAccessibilityAction={(event) => {
            step(event.nativeEvent.actionName === 'increment' ? 5 : -5);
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
