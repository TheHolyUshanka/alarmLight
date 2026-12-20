import type { ComponentProps } from 'react';
import { StyleSheet, type AccessibilityActionEvent } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, withSpring, type SharedValue } from 'react-native-reanimated';

import { colors, springs } from '../../../../theme';
import { formatClock, type MinutesOfDay } from '../../../../utils/time';
import { SCHEDULE_HANDLE_LABELS, type ScheduleHandle } from '../../types';
import { HANDLE_ACTIVE_SCALE, type DialLayout } from './dialLayout';
import { minutesToAngle, polarToPoint } from './geometry';
import type { HandleTimes } from './useHandleDragGesture';

const ACCESSIBILITY_ACTIONS = [
  { name: 'increment', label: 'One hour later' },
  { name: 'decrement', label: 'One hour earlier' },
];

type DialHandleProps = {
  layout: DialLayout;
  handle: ScheduleHandle;
  time: MinutesOfDay;
  icon: ComponentProps<typeof Feather>['name'];
  activeHandle: SharedValue<ScheduleHandle | null>;
  handleTimes: HandleTimes;
  onAccessibilityStep: (handle: ScheduleHandle, hourDelta: number) => void;
};

/** Visual handle only; touch dragging is handled by the dial's gesture. */
export function DialHandle({
  layout,
  handle,
  time,
  icon,
  activeHandle,
  handleTimes,
  onAccessibilityStep,
}: DialHandleProps) {
  const { center, trackRadius, handleSize } = layout;

  // Position uses a transform so moving the handle does not relayout the dial (and its SVG) on every hour.
  const positionStyle = useAnimatedStyle(() => {
    const point = polarToPoint(center, trackRadius, minutesToAngle(handleTimes.value[handle]));
    return {
      transform: [
        { translateX: point.x - handleSize / 2 },
        { translateY: point.y - handleSize / 2 },
      ],
    };
  });

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(activeHandle.value === handle ? HANDLE_ACTIVE_SCALE : 1, springs.handle) }],
  }));

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    onAccessibilityStep(handle, event.nativeEvent.actionName === 'increment' ? 1 : -1);
  };

  return (
    <Animated.View
      pointerEvents="none"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={SCHEDULE_HANDLE_LABELS[handle]}
      accessibilityValue={{ text: formatClock(time) }}
      accessibilityActions={ACCESSIBILITY_ACTIONS}
      onAccessibilityAction={handleAccessibilityAction}
      style={[styles.position, { width: handleSize, height: handleSize }, positionStyle]}
    >
      <Animated.View
        style={[
          styles.handle,
          {
            width: handleSize,
            height: handleSize,
            borderRadius: handleSize / 2,
          },
          scaleStyle,
        ]}
      >
        <Feather name={icon} size={handleSize * 0.4} color={colors.background} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  position: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  handle: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.textPrimary,
  },
});
