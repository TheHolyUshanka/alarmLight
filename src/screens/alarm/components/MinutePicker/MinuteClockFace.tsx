import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { colors, fonts } from '../../../../theme';
import { MINUTES_PER_HOUR, padTwoDigits } from '../../../../utils/time';

const DEGREES_PER_MINUTE = 360 / MINUTES_PER_HOUR;
const LABELED_MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);

type MinuteClockFaceProps = {
  size: number;
  minute: number;
  /** Updated on the UI thread so the hand and the digits do not wait for React. */
  displayedMinute: SharedValue<number>;
  onChange: (minute: number) => void;
};

function minuteFromPoint(x: number, y: number, center: number): number {
  'worklet';
  const angle = Math.atan2(x - center, center - y);
  const turn = (angle < 0 ? angle + 2 * Math.PI : angle) / (2 * Math.PI);
  return Math.round(turn * MINUTES_PER_HOUR) % MINUTES_PER_HOUR;
}

/** Shortest rotation from `current` to `target`, so the hand never spins the long way past 0. */
function nearestRotation(current: number, target: number): number {
  'worklet';
  const delta = ((((target - current) % 360) + 540) % 360) - 180;
  return current + delta;
}

/** Android-style clock face for picking a minute. Tap or drag anywhere on the face. */
export function MinuteClockFace({ size, minute, displayedMinute, onChange }: MinuteClockFaceProps) {
  const center = size / 2;
  const selectorRadius = size * 0.085;
  const numberRadius = center - selectorRadius - size * 0.02;
  const labelFontSize = size * 0.06;

  const rotation = useSharedValue(minute * DEGREES_PER_MINUTE);
  const lastMinute = useSharedValue(minute);
  const isDragging = useSharedValue(false);

  useEffect(() => {
    if (isDragging.value) return;
    lastMinute.value = minute;
    displayedMinute.value = minute;
    rotation.value = nearestRotation(rotation.value, minute * DEGREES_PER_MINUTE);
  }, [minute, displayedMinute, isDragging, lastMinute, rotation]);

  const handStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  const dotStyle = useAnimatedStyle(() => ({ opacity: displayedMinute.value % 5 === 0 ? 0 : 1 }));

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin((event) => {
          isDragging.value = true;
          const next = minuteFromPoint(event.x, event.y, center);
          rotation.value = nearestRotation(rotation.value, next * DEGREES_PER_MINUTE);
          if (next === lastMinute.value) return;
          lastMinute.value = next;
          displayedMinute.value = next;
          runOnJS(onChange)(next);
        })
        .onUpdate((event) => {
          const next = minuteFromPoint(event.x, event.y, center);
          rotation.value = nearestRotation(rotation.value, next * DEGREES_PER_MINUTE);
          if (next === lastMinute.value) return;
          lastMinute.value = next;
          displayedMinute.value = next;
          runOnJS(onChange)(next);
        })
        .onFinalize(() => {
          isDragging.value = false;
        }),
    [center, displayedMinute, isDragging, lastMinute, onChange, rotation],
  );

  const isBetweenLabels = minute % 5 !== 0;

  const renderLabel = (labeledMinute: number) => {
    const angle = (labeledMinute / MINUTES_PER_HOUR) * 2 * Math.PI;
    const x = center + numberRadius * Math.sin(angle);
    const y = center - numberRadius * Math.cos(angle);

    return (
      <Text
        key={labeledMinute}
        pointerEvents="none"
        style={[
          styles.label,
          {
            left: x - selectorRadius,
            top: y - selectorRadius,
            width: selectorRadius * 2,
            lineHeight: selectorRadius * 2,
            fontSize: labelFontSize,
          },
          labeledMinute === minute && styles.labelSelected,
        ]}
      >
        {padTwoDigits(labeledMinute)}
      </Text>
    );
  };

  // Unselected numbers sit under the hand so the selector covers them; the selected one is drawn on top of it.
  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.face, { width: size, height: size, borderRadius: center }]}
        accessibilityRole="adjustable"
        accessibilityLabel="Minutes"
        accessibilityValue={{ text: padTwoDigits(minute) }}
      >
        {LABELED_MINUTES.filter((labeledMinute) => labeledMinute !== minute).map(renderLabel)}

        <Animated.View style={[StyleSheet.absoluteFill, handStyle]} pointerEvents="none">
          <View style={[styles.hand, { left: center - 1, top: center - numberRadius, height: numberRadius }]} />
          <View
            style={[
              styles.selector,
              {
                left: center - selectorRadius,
                top: center - numberRadius - selectorRadius,
                width: selectorRadius * 2,
                height: selectorRadius * 2,
                borderRadius: selectorRadius,
              },
            ]}
          >
            <Animated.View style={[styles.selectorDot, dotStyle]} />
          </View>
        </Animated.View>

        <View style={[styles.centerDot, { left: center - 4, top: center - 4 }]} pointerEvents="none" />

        {!isBetweenLabels && renderLabel(minute)}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  face: {
    backgroundColor: colors.surface,
  },
  hand: {
    position: 'absolute',
    width: 2,
    backgroundColor: colors.accent,
  },
  selector: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  selectorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.textPrimary,
  },
  centerDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  label: {
    position: 'absolute',
    textAlign: 'center',
    fontFamily: fonts.semiBold,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  labelSelected: {
    color: colors.textPrimary,
  },
});
