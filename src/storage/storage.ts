// These names are part of the installed app's data format. Renaming one needs a migration.
export const LIGHTS_KEY = 'lights';
export const BRIDGES_KEY = 'hueBridges';
export const SCHEDULE_KEY = 'sleepSchedule';
export const RAMP_KEY = 'lightRamp';
export const HOME_CITY_KEY = 'homeCity';

export const NOISE_KEY = 'alarmLight.whiteNoise';

// All read-modify-write operations share a queue. A failed operation must not
// block future writes. Never wait for native synchronization inside this queue.
let tail = Promise.resolve();
export function serialized<T>(task: () => Promise<T>): Promise<T> {
  const result = tail.then(task);
  tail = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
