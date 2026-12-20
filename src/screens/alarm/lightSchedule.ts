import { lightArcColors } from '../../theme';
import type { ColorStop } from '../../utils/color';
import {
  durationBetween,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  wrapMinutes,
  type MinutesOfDay,
} from '../../utils/time';
import type { SleepSchedule } from './types';

/** How long the lights take to dim down before bedtime. */
export const LIGHT_DIM_DURATION = 3 * MINUTES_PER_HOUR;

/** How long the lights take to brighten up before the alarm. */
export const LIGHT_BRIGHTEN_DURATION = MINUTES_PER_HOUR;

/**
 * Epoch time when the fade that is running right now ends, or null when no fade is in progress.
 * A manual light switch uses this so the current fade lets go without cancelling the later one.
 */
export function activeFadeEnd(
  bedtime: MinutesOfDay,
  wakeUp: MinutesOfDay,
  requestedDim: number,
  requestedBrighten: number,
  now = new Date(),
): number | null {
  const { dimDuration, brightenDuration } = clampRampDurations(bedtime, wakeUp, requestedDim, requestedBrighten);
  const phases = [
    { endMinute: bedtime, duration: dimDuration },
    { endMinute: wakeUp, duration: brightenDuration },
  ];
  const instant = now.getTime();
  let endAt: number | null = null;
  let startedAt = -1;

  for (const phase of phases) {
    if (phase.duration <= 0) continue;
    for (let dayDelta = -1; dayDelta <= 1; dayDelta += 1) {
      const end = dateAtMinute(now, dayDelta, phase.endMinute);
      const start = new Date(end.getTime());
      start.setMinutes(start.getMinutes() - phase.duration);
      const startMillis = start.getTime();
      const endMillis = end.getTime();
      if (instant < startMillis || instant >= endMillis || startMillis < startedAt) continue;
      startedAt = startMillis;
      endAt = endMillis;
    }
  }

  return endAt;
}

function dateAtMinute(base: Date, dayDelta: number, minuteOfDay: number): Date {
  const date = new Date(base.getTime());
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + dayDelta);
  date.setMinutes(minuteOfDay);
  return date;
}

/** Keeps the evening fade in the waking day and the morning fade inside the sleep gap. */
export function clampRampDurations(
  bedtime: MinutesOfDay,
  wakeUp: MinutesOfDay,
  dimDuration: number,
  brightenDuration: number,
): { dimDuration: number; brightenDuration: number } {
  'worklet';
  const sleepDuration = durationBetween(bedtime, wakeUp);
  return {
    dimDuration: Math.min(Math.max(dimDuration, 0), MINUTES_PER_DAY - sleepDuration),
    brightenDuration: Math.min(Math.max(brightenDuration, 0), sleepDuration),
  };
}

export type LightArc = {
  /** When the lights start dimming. */
  start: MinutesOfDay;
  /** Total length of the arc in minutes, from `start` until wake-up. */
  duration: number;
  /** Share of the arc spent dimming, from the start to bedtime. */
  dimFraction: number;
  /** Share of the arc spent brightening into the alarm. */
  wakeFraction: number;
  stops: ColorStop[];
};

/** The part of the day the connected lights are fading, drawn as the colored arc on the dial. */
export function getLightArc(
  { bedtime, wakeUp }: SleepSchedule,
  requestedDim: number = LIGHT_DIM_DURATION,
  requestedBrighten: number = LIGHT_BRIGHTEN_DURATION,
): LightArc {
  'worklet';
  const { dimDuration, brightenDuration } = clampRampDurations(bedtime, wakeUp, requestedDim, requestedBrighten);
  const duration = Math.max(dimDuration + durationBetween(bedtime, wakeUp), 1);

  const dimFraction = dimDuration / duration;
  // Place the night color in the middle of the sleep window, after the dim and before the wake blend.
  const wakeBlend = Math.min(Math.max(dimDuration, brightenDuration), Math.max(duration - dimDuration, brightenDuration));
  const wakeFraction = wakeBlend / duration;
  const nightAt = dimFraction + (1 - wakeFraction - dimFraction) * 0.5;

  return {
    start: wrapMinutes(bedtime - dimDuration),
    duration,
    dimFraction,
    wakeFraction,
    stops: [
      { offset: 0, color: lightArcColors.dimStart },
      { offset: nightAt, color: lightArcColors.night },
      { offset: 1, color: lightArcColors.wake },
    ],
  };
}

export function isWithinLightArc(arc: LightArc, time: MinutesOfDay): boolean {
  'worklet';
  return durationBetween(arc.start, time) <= arc.duration;
}
