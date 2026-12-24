import { reportError } from '@shared/errors';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getSleepSchedule } from '@storage/alarmRepository';
import { setSleepSchedule } from '@features/alarm/services/planChanges';
import { getHour, toMinutesOfDay, type MinutesOfDay } from '@shared/utils/time';
import { DEFAULT_SLEEP_SCHEDULE } from '../rampSettings';
import { canMoveHandleToHour, isValidSchedule, nearestValidMinute } from '../utils/sleepLimits';
import type { ScheduleHandle, SleepSchedule } from '../types';

function withMinute(schedule: SleepSchedule, handle: ScheduleHandle, minute: number): SleepSchedule {
  const hour = getHour(schedule[handle]);
  const validMinute = nearestValidMinute(schedule, handle, hour, minute);
  const proposed = { ...schedule, [handle]: toMinutesOfDay(hour, validMinute) };
  return isValidSchedule(proposed) ? proposed : schedule;
}

/**
 * Hour drags are drafts. Persist only a completed hour or a confirmed minute so dragging does not
 * reschedule Android alarms on every movement.
 */
export function useSleepSchedule() {
  const [schedule, setSchedule] = useState<SleepSchedule>(DEFAULT_SLEEP_SCHEDULE);
  const current = useRef(DEFAULT_SLEEP_SCHEDULE);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSleepSchedule()
      .then((saved) => {
        if (cancelled) return;
        current.current = saved;
        setSchedule(saved);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) reportError('alarm', 'Could not load your schedule.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback((next: SleepSchedule, persist = true) => {
    current.current = next;
    setSchedule(next);
    if (persist) void setSleepSchedule(next).catch(() => reportError('alarm', 'Could not save your schedule.'));
  }, []);

  const setHour = useCallback(
    (handle: ScheduleHandle, hour: number, persist = false) => {
      if (canMoveHandleToHour(current.current, handle, hour)) {
        update({ ...current.current, [handle]: toMinutesOfDay(hour) }, persist);
      }
    },
    [update],
  );

  const commitHour = useCallback((handle: ScheduleHandle, hour: number) => setHour(handle, hour, true), [setHour]);
  const commitMinute = useCallback(
    (handle: ScheduleHandle, minute: number) => update(withMinute(current.current, handle, minute)),
    [update],
  );
  const revertHandle = useCallback(
    (handle: ScheduleHandle, time: MinutesOfDay) => update({ ...current.current, [handle]: time }, false),
    [update],
  );

  return { schedule, loaded, setHour, commitHour, commitMinute, revertHandle };
}
