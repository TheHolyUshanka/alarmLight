import { useEffect, useRef, useState } from 'react';
import { getNoisePreferences, saveNoisePreferences } from '@storage/preferencesRepository';
import { reportError } from '@shared/errors';

const tracks = { Rain: true, Ocean: true, Wind: true, 'White noise': true };
export type NoiseSound = keyof typeof tracks;
export const noiseDurations = [15, 30, 60, 0] as const;
export type NoiseSettings = {
  sound: NoiseSound;
  volume: number;
  minutes: (typeof noiseDurations)[number];
};

const defaults: NoiseSettings = { sound: 'Rain', volume: 35, minutes: 30 };

export function noiseDuration(minutes: number) {
  return minutes === 0 ? 'All night' : minutes === 60 ? '1 hour' : minutes + ' min';
}

export function readSettings(raw: string | null): NoiseSettings {
  if (!raw) return defaults;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return defaults;
  }
  if (
    !data ||
    !Object.prototype.hasOwnProperty.call(tracks, data.sound) ||
    !noiseDurations.includes(data.minutes) ||
    !Number.isInteger(data.volume) ||
    data.volume < 0 ||
    data.volume > 100
  )
    return defaults;
  return data;
}

/** Fixed timers measure elapsed time. All night uses the next local wake time
 * and advances the calendar date to keep the same hour across DST transitions. */
export function noiseDeadline(started: number, wakeUp: number, minutes: number) {
  if (minutes) return started + minutes * 60_000;
  const wake = new Date(started);
  wake.setHours(Math.floor(wakeUp / 60), wakeUp % 60, 0, 0);
  if (wake.getTime() <= started) wake.setDate(wake.getDate() + 1);
  return wake.getTime();
}

export function useNoiseSettings() {
  const [settings, setSettings] = useState(defaults);
  const edited = useRef(false);
  useEffect(() => {
    let active = true;
    getNoisePreferences()
      .then((raw) => {
        if (active && !edited.current) setSettings(readSettings(raw));
      })
      .catch(() => reportError('noise', 'Could not load white noise settings.'));
    return () => {
      active = false;
    };
  }, []);

  function save(next: NoiseSettings) {
    edited.current = true;
    setSettings(next);
    void saveNoisePreferences(next).catch(() => reportError('noise', 'Could not save white noise settings.'));
  }

  return { settings, save };
}
