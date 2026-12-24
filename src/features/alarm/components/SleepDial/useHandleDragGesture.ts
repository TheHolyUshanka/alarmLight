import { useCallback, useEffect, useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { runOnJS, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { getHour, MINUTES_PER_HOUR } from '@shared/utils/time';
import { moveHourToward } from '@features/alarm/utils/sleepLimits';
import type { ScheduleHandle, SleepSchedule } from '@features/alarm/types';
import type { DialLayout } from './dialLayout';
import { angleToNearestHour, minutesToAngle, pointToAngle, polarToPoint, type Point } from './geometry';

type UseHandleDragGestureOptions = {
  layout: DialLayout;
  schedule: SleepSchedule;
  /** Called once, before the handle moves, so the previous time can be restored. Must be a stable function. */
  onGestureStart: (handle: ScheduleHandle) => void;
  /** Commits an hour when a drag ends on a different hour, and when accessibility steps the handle. Must be a stable function. */
  onHourChange: (handle: ScheduleHandle, hour: number) => void;
  /** Called when a handle is released after a tap or drag. Must be a stable function. */
  onRelease: (handle: ScheduleHandle) => void;
};

function findHandleAt(point: Point, times: SleepSchedule, layout: DialLayout): ScheduleHandle | null {
  'worklet';
  let closestHandle: ScheduleHandle | null = null;
  let closestDistance = layout.handleHitRadius;

  const handles: ScheduleHandle[] = ['bedtime', 'wakeUp'];
  for (const handle of handles) {
    const handlePosition = polarToPoint(layout.center, layout.trackRadius, minutesToAngle(times[handle]));
    const distance = Math.hypot(point.x - handlePosition.x, point.y - handlePosition.y);

    if (distance < closestDistance) {
      closestDistance = distance;
      closestHandle = handle;
    }
  }

  return closestHandle;
}

type TouchPoint = { x: number; y: number; absoluteX: number; absoluteY: number };

/**
 * Movement since the finger went down. Android does not agree with itself about whether a touch
 * coordinate is local to the dial or to the window, so whichever pair actually changes is used.
 */
function movementSinceStart(touch: TouchPoint, start: TouchPoint): Point {
  'worklet';
  const localX = touch.x - start.x;
  const localY = touch.y - start.y;
  const windowX = touch.absoluteX - start.absoluteX;
  const windowY = touch.absoluteY - start.absoluteY;

  if (Math.hypot(windowX, windowY) > Math.hypot(localX, localY)) {
    return { x: windowX, y: windowY };
  }
  return { x: localX, y: localY };
}

/**
 * Drag gesture for the whole dial. It only activates when a touch starts on a handle,
 * so touches elsewhere (like the center readouts) pass through.
 */
export function useHandleDragGesture({
  layout,
  schedule,
  onGestureStart,
  onHourChange,
  onRelease,
}: UseHandleDragGestureOptions) {
  const activeHandle = useSharedValue<ScheduleHandle | null>(null);
  const lastReportedHour = useSharedValue(-1);
  // Drawn from this value, so the knob and the clock move before React re-renders.
  const handleTimes = useSharedValue<SleepSchedule>(schedule);
  const touchStart = useSharedValue<TouchPoint>({ x: 0, y: 0, absoluteX: 0, absoluteY: 0 });
  const handleStart = useSharedValue<Point>({ x: 0, y: 0 });
  const timeAtStart = useSharedValue(0);

  // React state is committed once, on release. Updating it every hour re-rendered the whole dial
  // mid-drag and stalled the next touch on the JS thread.
  const finishGesture = useCallback(
    (handle: ScheduleHandle, hour: number, hourChanged: boolean) => {
      if (hourChanged) onHourChange(handle, hour);
      onRelease(handle);
    },
    [onHourChange, onRelease],
  );

  useEffect(() => {
    if (activeHandle.value !== null) return;
    handleTimes.value = { bedtime: schedule.bedtime, wakeUp: schedule.wakeUp };
  }, [schedule, activeHandle, handleTimes]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .manualActivation(true)
        .onTouchesDown((event, stateManager) => {
          const touch = event.allTouches[0];
          if (!touch) {
            stateManager.fail();
            return;
          }

          const handle = findHandleAt(touch, handleTimes.value, layout);
          if (handle === null) {
            stateManager.fail();
            return;
          }

          activeHandle.value = handle;
          touchStart.value = touch;
          timeAtStart.value = handleTimes.value[handle];
          handleStart.value = polarToPoint(layout.center, layout.trackRadius, minutesToAngle(timeAtStart.value));
          lastReportedHour.value = getHour(timeAtStart.value);
          runOnJS(onGestureStart)(handle);
          stateManager.activate();
        })
        .onTouchesMove((event, stateManager) => {
          const handle = activeHandle.value;
          if (handle === null) return;

          // activate() during the initial touch is ignored, because the gesture has not begun yet.
          stateManager.activate();
          const touch = event.changedTouches[0] ?? event.allTouches[0];
          if (!touch) return;

          const movement = movementSinceStart(touch, touchStart.value);
          const finger = { x: handleStart.value.x + movement.x, y: handleStart.value.y + movement.y };
          const targetHour = angleToNearestHour(pointToAngle(layout.center, finger));
          const hour = moveHourToward(lastReportedHour.value, targetHour, handle, handleTimes.value);
          if (hour === lastReportedHour.value) return;

          lastReportedHour.value = hour;
          const nextTime = hour * MINUTES_PER_HOUR;
          handleTimes.value =
            handle === 'bedtime'
              ? { bedtime: nextTime, wakeUp: handleTimes.value.wakeUp }
              : { bedtime: handleTimes.value.bedtime, wakeUp: nextTime };
        })
        .onFinalize(() => {
          const handle = activeHandle.value;
          if (handle === null) return;

          const hour = lastReportedHour.value;
          const hourChanged = hour !== getHour(timeAtStart.value);
          if (!hourChanged) {
            handleTimes.value =
              handle === 'bedtime'
                ? { bedtime: timeAtStart.value, wakeUp: handleTimes.value.wakeUp }
                : { bedtime: handleTimes.value.bedtime, wakeUp: timeAtStart.value };
          }

          activeHandle.value = null;
          runOnJS(finishGesture)(handle, hour, hourChanged);
        }),
    [
      layout,
      onGestureStart,
      finishGesture,
      activeHandle,
      lastReportedHour,
      handleTimes,
      touchStart,
      handleStart,
      timeAtStart,
    ],
  );

  return { gesture, activeHandle, handleTimes };
}

export type HandleTimes = SharedValue<SleepSchedule>;
