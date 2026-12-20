import { useCallback, useEffect, useState } from 'react';

import Database from '../../../../handlers/Database';
import { getHour, toMinutesOfDay, type MinutesOfDay } from '../../../utils/time';
import { DEFAULT_SLEEP_SCHEDULE } from '../rampSettings';
import { canMoveHandleToHour, isValidSchedule, nearestValidMinute } from '../sleepLimits';
import type { ScheduleHandle, SleepSchedule } from '../types';

function withMinute(schedule: SleepSchedule, handle: ScheduleHandle, minute: number): SleepSchedule {
  const hour = getHour(schedule[handle]);
  const validMinute = nearestValidMinute(schedule, handle, hour, minute);
  const proposed = { ...schedule, [handle]: toMinutesOfDay(hour, validMinute) };
  return isValidSchedule(proposed) ? proposed : schedule;
}

export function useSleepSchedule() {
  const [schedule, setSchedule] = useState<SleepSchedule>(DEFAULT_SLEEP_SCHEDULE);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Database.getSleepSchedule().then((saved) => {
      if (cancelled) return;
      setSchedule(saved);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Moves a handle to the start of `hour`, dropping its minutes.
   * Ignored when that would make the handles meet, cross, or end up more than 10 hours apart.
   * The dial drag is not saved until the minute picker confirms or restores the previous time.
   */
  const setHour = useCallback((handle: ScheduleHandle, hour: number) => {
    setSchedule((previous) => {
      if (!canMoveHandleToHour(previous, handle, hour)) return previous;
      return { ...previous, [handle]: toMinutesOfDay(hour) };
    });
  }, []);

  /** Accessibility adjustments have no minute picker, so the hour is saved immediately. */
  const commitHour = useCallback((handle: ScheduleHandle, hour: number) => {
    setSchedule((previous) => {
      if (!canMoveHandleToHour(previous, handle, hour)) return previous;
      const next = { ...previous, [handle]: toMinutesOfDay(hour) };
      void Database.setSleepSchedule(next);
      return next;
    });
  }, []);

  /** Saves the minute chosen in the picker, including any hour the dial drag already moved. */
  const commitMinute = useCallback((handle: ScheduleHandle, minute: number) => {
    setSchedule((previous) => {
      const next = withMinute(previous, handle, minute);
      void Database.setSleepSchedule(next);
      return next;
    });
  }, []);

  /** Puts a handle back to an exact time and saves that restored schedule. */
  const revertHandle = useCallback((handle: ScheduleHandle, time: MinutesOfDay) => {
    setSchedule((previous) => {
      const next = { ...previous, [handle]: time };
      void Database.setSleepSchedule(next);
      return next;
    });
  }, []);

  return { schedule, loaded, setHour, commitHour, commitMinute, revertHandle };
}
