import {
  durationBetween,
  getHour,
  MINUTES_PER_HOUR,
  toMinutesOfDay,
  type MinutesOfDay,
} from '../../utils/time';
import type { ScheduleHandle, SleepSchedule } from './types';

/** The two handles must stay apart, so one can never sit on top of the other. */
export const MIN_SLEEP_DURATION = 1;

/** Longest allowed gap between bedtime and wake-up. */
export const MAX_SLEEP_DURATION = 10 * MINUTES_PER_HOUR;

const OTHER_HANDLE: Record<ScheduleHandle, ScheduleHandle> = {
  bedtime: 'wakeUp',
  wakeUp: 'bedtime',
};

export function otherHandle(handle: ScheduleHandle): ScheduleHandle {
  return OTHER_HANDLE[handle];
}

function withHandleTime(schedule: SleepSchedule, handle: ScheduleHandle, time: MinutesOfDay): SleepSchedule {
  return { ...schedule, [handle]: time };
}

/** Bedtime and wake-up stay in order, and the sleep between them is at most 10 hours. */
export function isValidSchedule(schedule: SleepSchedule): boolean {
  'worklet';
  const sleepDuration = durationBetween(schedule.bedtime, schedule.wakeUp);
  return sleepDuration >= MIN_SLEEP_DURATION && sleepDuration <= MAX_SLEEP_DURATION;
}

function isHourValid(handle: ScheduleHandle, hour: number, times: SleepSchedule): boolean {
  'worklet';
  const proposed = hour * MINUTES_PER_HOUR;
  const bedtime = handle === 'bedtime' ? proposed : times.bedtime;
  const wakeUp = handle === 'wakeUp' ? proposed : times.wakeUp;
  return isValidSchedule({ bedtime, wakeUp });
}

/**
 * Walks from `currentHour` toward `targetHour`, stopping at the last hour that keeps the handles
 * from crossing or ending up more than 10 hours apart.
 */
export function moveHourToward(
  currentHour: number,
  targetHour: number,
  handle: ScheduleHandle,
  times: SleepSchedule,
): number {
  'worklet';
  let hour = currentHour;
  let remaining = (targetHour - currentHour + 24) % 24;
  if (remaining === 0) return hour;
  const step = remaining <= 12 ? 1 : -1;
  if (step < 0) remaining = 24 - remaining;

  for (let i = 0; i < remaining; i += 1) {
    const next = (hour + step + 24) % 24;
    if (!isHourValid(handle, next, times)) break;
    hour = next;
  }
  return hour;
}

/**
 * The minute within `hour` closest to `minute` that keeps the schedule valid.
 * Returns `minute` unchanged when the whole hour is out of range; callers then keep the previous time.
 */
export function nearestValidMinute(
  schedule: SleepSchedule,
  handle: ScheduleHandle,
  hour: number,
  minute: number,
): number {
  let closestMinute = minute;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (let candidate = 0; candidate < MINUTES_PER_HOUR; candidate += 1) {
    const proposed = withHandleTime(schedule, handle, toMinutesOfDay(hour, candidate));
    if (!isValidSchedule(proposed)) continue;

    const distance = Math.abs(candidate - minute);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestMinute = candidate;
    }
  }

  return closestDistance === Number.POSITIVE_INFINITY ? minute : closestMinute;
}

/** True when moving `handle` to the start of `hour` still leaves a valid schedule. */
export function canMoveHandleToHour(schedule: SleepSchedule, handle: ScheduleHandle, hour: number): boolean {
  if (getHour(schedule[handle]) === hour) return false;

  return isValidSchedule(withHandleTime(schedule, handle, toMinutesOfDay(hour)));
}
