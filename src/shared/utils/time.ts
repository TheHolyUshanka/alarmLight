export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;
export const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR;

/** A time of day expressed as minutes after midnight (0–1439). */
export type MinutesOfDay = number;

export function wrapMinutes(minutes: number): MinutesOfDay {
  'worklet';
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function toMinutesOfDay(hour: number, minute = 0): MinutesOfDay {
  return wrapMinutes(hour * MINUTES_PER_HOUR + minute);
}

export function getHour(time: MinutesOfDay): number {
  'worklet';
  return Math.floor(time / MINUTES_PER_HOUR);
}

export function getMinute(time: MinutesOfDay): number {
  'worklet';
  return time % MINUTES_PER_HOUR;
}

/** Clockwise duration between two times, e.g. 23:00 → 07:00 is 480 minutes. */
export function durationBetween(from: MinutesOfDay, to: MinutesOfDay): number {
  'worklet';
  return wrapMinutes(to - from);
}

export function padTwoDigits(value: number): string {
  'worklet';
  return value.toString().padStart(2, '0');
}

export function formatClock(time: MinutesOfDay): string {
  'worklet';
  return `${padTwoDigits(getHour(time))}:${padTwoDigits(getMinute(time))}`;
}
