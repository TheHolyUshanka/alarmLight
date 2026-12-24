import { useCallback, useRef, useState } from 'react';
import { getHour, type MinutesOfDay } from '@shared/utils/time';
import { nearestValidMinute } from '../utils/sleepLimits';
import type { ScheduleHandle } from '../types';
import { useSleepSchedule } from './useSleepSchedule';

type MinutePickerState = {
  handle: ScheduleHandle;
  visible: boolean;
};

/** Treat a drag followed by the minute dialog as one edit. Keep the pre-drag
 * value until confirmation so dismissing can restore it without a storage write.
 * Stable gesture callbacks read the latest schedule from the ref. */
export function useDialEditor() {
  const { schedule, loaded: scheduleLoaded, setHour, commitHour, commitMinute, revertHandle } = useSleepSchedule();
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;
  // Time each handle had when its drag started, so Dismiss can put it back.
  const timeBeforeEdit = useRef<Partial<Record<ScheduleHandle, MinutesOfDay>>>({});
  // `handle` is kept while closing so the dialog's content doesn't change during its exit animation.
  const [minutePicker, setMinutePicker] = useState<MinutePickerState>({ handle: 'bedtime', visible: false });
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

  return {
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
  };
}
