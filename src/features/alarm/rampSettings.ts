import config from '@shared/alarmConfig.json';
import { LIGHT_BRIGHTEN_DURATION, LIGHT_DIM_DURATION } from './utils/lightSchedule';
import type { SleepSchedule } from './types';
import { toMinutesOfDay } from '@shared/utils/time';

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

export type AlarmTone = { id: string; title: string };
export const violetCity: AlarmTone = { id: 'violet', title: 'Violet City' };

export type LightRampSettings = {
  alarmTone: AlarmTone;
  /** The Alarm button on the Alarm screen. While this is off, no fades run. */
  enabled: boolean;
  /** Include the evening and morning fades in the daily alarm. */
  lightsEnabled: boolean;
  /** Percentage of the system alarm volume. Zero keeps the wake screen silent. */
  alarmVolume: number;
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
  alarmTone: violetCity,
  enabled: true,
  lightsEnabled: true,
  alarmVolume: config.DEFAULT_ALARM_VOLUME,
  dimDuration: LIGHT_DIM_DURATION,
  brightenDuration: LIGHT_BRIGHTEN_DURATION,
  dimStartBrightness: config.DIM_START_BRIGHTNESS,
  dimEndBrightness: config.DIM_END_BRIGHTNESS,
  brightenStartBrightness: config.BRIGHTEN_START_BRIGHTNESS,
  brightenEndBrightness: config.BRIGHTEN_END_BRIGHTNESS,
  targetIds: [],
};

export function formatRampDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${remainder} min`;
  if (remainder === 0) return hours === 1 ? '1 hour' : `${hours} hours`;
  return `${hours} h ${remainder} min`;
}
