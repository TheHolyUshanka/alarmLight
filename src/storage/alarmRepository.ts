import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_LIGHT_RAMP, DEFAULT_SLEEP_SCHEDULE, type LightRampSettings } from '@features/alarm/rampSettings';
import type { SleepSchedule } from '@features/alarm/types';
import { isValidSchedule } from '@features/alarm/utils/sleepLimits';
import { serialized, SCHEDULE_KEY, RAMP_KEY } from './storage';
import { parseSchedule, parseRamp } from './validators';

export async function getSleepSchedule(): Promise<SleepSchedule> {
  const raw = await AsyncStorage.getItem(SCHEDULE_KEY);
  if (!raw) return DEFAULT_SLEEP_SCHEDULE;
  try {
    return parseSchedule(JSON.parse(raw) as unknown);
  } catch {
    return DEFAULT_SLEEP_SCHEDULE;
  }
}

export async function setSleepSchedule(schedule: SleepSchedule): Promise<void> {
  if (!isValidSchedule(schedule)) return;
  await serialized(() => AsyncStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule)));
}

export async function getLightRamp(): Promise<LightRampSettings> {
  const raw = await AsyncStorage.getItem(RAMP_KEY);
  if (!raw) return DEFAULT_LIGHT_RAMP;
  try {
    return parseRamp(JSON.parse(raw) as unknown);
  } catch {
    return DEFAULT_LIGHT_RAMP;
  }
}

/** Merge just the edited fields under the write lock. An open alarm screen can
 * still hold old target IDs after a light was removed on another tab. */
export function patchLightRamp(patch: Partial<LightRampSettings>) {
  return serialized(async () => {
    const current = await getLightRamp();
    const saved = parseRamp({ ...current, ...patch });
    await AsyncStorage.setItem(RAMP_KEY, JSON.stringify(saved));
    return saved;
  });
}
