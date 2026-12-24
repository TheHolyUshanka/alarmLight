import { lightArcColors } from '@theme';
import type { ColorStop } from '@shared/utils/color';
import {
  durationBetween,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  wrapMinutes,
  type MinutesOfDay,
} from '@shared/utils/time';
import type { SleepSchedule } from '../types';

/** How long the lights take to dim down before bedtime. */
export const LIGHT_DIM_DURATION = 3 * MINUTES_PER_HOUR;

/** How long the lights take to brighten up before the alarm. */
export const LIGHT_BRIGHTEN_DURATION = MINUTES_PER_HOUR;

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
  const wakeBlend = Math.min(
    Math.max(dimDuration, brightenDuration),
    Math.max(duration - dimDuration, brightenDuration),
  );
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
