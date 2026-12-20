import { LIGHT_BRIGHTEN_DURATION, LIGHT_DIM_DURATION } from './lightSchedule';
import type { SleepSchedule } from './types';
import { toMinutesOfDay } from '../../utils/time';

/** Shortest fade the duration slider offers. */
export const MIN_RAMP_MINUTES = 10;

/** Longest fade the duration slider offers. */
export const MAX_RAMP_MINUTES = 4 * 60;

/** The duration slider and its accessibility buttons move in this many minutes. */
export const RAMP_STEP_MINUTES = 5;

export const DEFAULT_SLEEP_SCHEDULE: SleepSchedule = {
  bedtime: toMinutesOfDay(0),
  wakeUp: toMinutesOfDay(8),
};

export type LightRampSettings = {
  /** The Alarm button on the Alarm screen. While this is off, no fades run. */
  enabled: boolean;
  dimDuration: number;
  brightenDuration: number;
  /** 1–100. Evening fade begins here. */
  dimStartBrightness: number;
  /** 1–100. Evening fade ends here, then the app stops controlling the lights. */
  dimEndBrightness: number;
  /** 1–100. Morning fade begins here and turns the lights on. */
  brightenStartBrightness: number;
  /** 1–100. Morning fade ends here and leaves the lights on. */
  brightenEndBrightness: number;
  /** Saved light ids that follow the schedule. Empty until the user picks some. */
  targetIds: string[];
};

export const DEFAULT_LIGHT_RAMP: LightRampSettings = {
  enabled: true,
  dimDuration: LIGHT_DIM_DURATION,
  brightenDuration: LIGHT_BRIGHTEN_DURATION,
  dimStartBrightness: 70,
  dimEndBrightness: 8,
  brightenStartBrightness: 8,
  brightenEndBrightness: 80,
  targetIds: [],
};

export function formatRampDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${remainder} min`;
  if (remainder === 0) return hours === 1 ? '1 hour' : `${hours} hours`;
  return `${hours} h ${remainder} min`;
}

export function stepRampDuration(minutes: number, direction: -1 | 1): number {
  const next = minutes + direction * RAMP_STEP_MINUTES;
  return Math.max(MIN_RAMP_MINUTES, Math.min(MAX_RAMP_MINUTES, next));
}
