import { Platform } from 'react-native';

import Database from '../../handlers/Database';
import type { LightRampSettings } from '../screens/alarm/rampSettings';
import type { SleepSchedule } from '../screens/alarm/types';
import { applyNativePlan } from './alarmModule';
import { hueHttpPort } from './hue';
import { sameBridgeId, type HueBridgeRecord, type SavedTarget } from './types';

type NativeTarget = {
  kind: 'elgato' | 'hue-room' | 'hue-selection';
  ip: string;
  port: number;
  username?: string;
  groupId?: string;
  lightIds?: string[];
};

/** Connection details the foreground service can use without starting JavaScript. */
export type NativeLightPlan = {
  enabled: boolean;
  bedtime: number;
  wakeUp: number;
  dimDuration: number;
  brightenDuration: number;
  dimStartBrightness: number;
  dimEndBrightness: number;
  brightenStartBrightness: number;
  brightenEndBrightness: number;
  targets: NativeTarget[];
};

function nativeTargets(ids: string[], targets: SavedTarget[], bridges: HueBridgeRecord[]): NativeTarget[] {
  const chosen = new Set(ids);
  const result: NativeTarget[] = [];

  for (const target of targets) {
    if (!chosen.has(target.id)) continue;
    if (target.kind === 'elgato') {
      result.push({ kind: 'elgato', ip: target.ip, port: target.port });
      continue;
    }

    const bridge = bridges.find((item) => sameBridgeId(item.id, target.bridgeId));
    if (!bridge) continue;
    const connection = { ip: bridge.ip, port: hueHttpPort(bridge.port), username: bridge.username };
    if (target.kind === 'hue-room') {
      result.push({ kind: 'hue-room', ...connection, groupId: target.groupId });
    } else {
      result.push({ kind: 'hue-selection', ...connection, lightIds: target.lightIds });
    }
  }

  return result;
}

export function buildNativePlan(
  schedule: SleepSchedule,
  ramp: LightRampSettings,
  targets: SavedTarget[],
  bridges: HueBridgeRecord[],
): NativeLightPlan {
  return {
    enabled: ramp.enabled,
    bedtime: schedule.bedtime,
    wakeUp: schedule.wakeUp,
    dimDuration: ramp.dimDuration,
    brightenDuration: ramp.brightenDuration,
    dimStartBrightness: ramp.dimStartBrightness,
    dimEndBrightness: ramp.dimEndBrightness,
    brightenStartBrightness: ramp.brightenStartBrightness,
    brightenEndBrightness: ramp.brightenEndBrightness,
    targets: nativeTargets(ramp.targetIds, targets, bridges),
  };
}

let timer: ReturnType<typeof setTimeout> | null = null;
let waiters: Array<() => void> = [];

/**
 * Pushes the saved schedule, fade settings, and current light addresses to AlarmManager.
 * Calls made close together collapse into one push so discovery does not restart a fade per device.
 */
export function syncNativePlan(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();

  return new Promise((resolve) => {
    waiters.push(resolve);
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const done = waiters;
      waiters = [];
      timer = null;
      void runSync().finally(() => {
        done.forEach((finish) => finish());
      });
    }, 200);
  });
}

async function runSync(): Promise<void> {
  try {
    const [schedule, ramp, targets, bridges] = await Promise.all([
      Database.getSleepSchedule(),
      Database.getLightRamp(),
      Database.getTargets(),
      Database.getHueBridges(),
    ]);
    await applyNativePlan(buildNativePlan(schedule, ramp, targets, bridges));
  } catch (error) {
    console.warn('Could not update the light schedule.', error);
  }
}
