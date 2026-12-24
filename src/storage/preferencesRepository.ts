import type { NoiseSettings } from '@features/whiteNoise/noiseSettings';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { HomeCity } from '@features/alarm/homeCity';
import { parseHomeCity } from './validators';
import { HOME_CITY_KEY, NOISE_KEY, serialized } from './storage';

export function getNoisePreferences() {
  return AsyncStorage.getItem(NOISE_KEY);
}
export function saveNoisePreferences(settings: NoiseSettings) {
  return serialized(() => AsyncStorage.setItem(NOISE_KEY, JSON.stringify(settings)));
}
export async function getHomeCity(): Promise<HomeCity | null> {
  const raw = await AsyncStorage.getItem(HOME_CITY_KEY);
  if (!raw) return null;
  try {
    return parseHomeCity(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

/** Display-only. Does not reschedule light alarms. */
export async function setHomeCity(city: HomeCity): Promise<void> {
  const parsed = parseHomeCity(city);
  if (!parsed) return;
  await serialized(() => AsyncStorage.setItem(HOME_CITY_KEY, JSON.stringify(parsed)));
}
