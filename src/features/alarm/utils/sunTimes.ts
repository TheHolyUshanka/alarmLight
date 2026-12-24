import { getTimes } from 'suncalc';

import { toMinutesOfDay, type MinutesOfDay } from '@shared/utils/time';
import type { HomeCity } from '../homeCity';
import type { SunTimes } from '../types';

export const PLACEHOLDER_SUN_TIMES: SunTimes = {
  sunset: toMinutesOfDay(16, 44),
  sunrise: toMinutesOfDay(7, 0),
};

function readPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number {
  return Number(parts.find((part) => part.type === type)?.value);
}

/** Clock time in `timeZone`, or null when the instant is missing or the zone is invalid. */
function minutesInTimeZone(date: Date | null, timeZone: string): MinutesOfDay | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const hour = readPart(parts, 'hour');
    const minute = readPart(parts, 'minute');
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
    return toMinutesOfDay(hour % 24, minute);
  } catch {
    return null;
  }
}

/** Minutes east of UTC for `timeZone` at `date`. SunCalc uses that sign for the civil day. */
function utcOffsetMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  let hour = readPart(parts, 'hour');
  if (hour === 24) hour = 0;
  const asUtc = Date.UTC(
    readPart(parts, 'year'),
    readPart(parts, 'month') - 1,
    readPart(parts, 'day'),
    hour,
    readPart(parts, 'minute'),
    readPart(parts, 'second'),
  );
  return Math.round((asUtc - date.getTime()) / 60_000);
}

export function sunTimesFor(date: Date, city: HomeCity): SunTimes {
  try {
    const times = getTimes(date, city.latitude, city.longitude, 0, utcOffsetMinutes(date, city.timeZone));
    return {
      sunset: minutesInTimeZone(times.sunset, city.timeZone) ?? PLACEHOLDER_SUN_TIMES.sunset,
      sunrise: minutesInTimeZone(times.sunrise, city.timeZone) ?? PLACEHOLDER_SUN_TIMES.sunrise,
    };
  } catch {
    return PLACEHOLDER_SUN_TIMES;
  }
}

/** Delay until the next civil midnight in `timeZone`, at least one second. */
export function msUntilNextCityMidnight(timeZone: string, now = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const hour = readPart(parts, 'hour') % 24;
    const minute = readPart(parts, 'minute');
    const second = readPart(parts, 'second');
    if (![hour, minute, second].every((value) => Number.isFinite(value))) return 60_000;
    const remainingSeconds = (23 - hour) * 3600 + (59 - minute) * 60 + (60 - second);
    return Math.max(remainingSeconds, 1) * 1000;
  } catch {
    return 60 * 60 * 1000;
  }
}
