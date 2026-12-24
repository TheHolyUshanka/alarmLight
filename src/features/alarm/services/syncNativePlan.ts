import { Platform } from 'react-native';

import { readPlanInputs } from '@storage/planSnapshot';
import type { LightRampSettings } from '../rampSettings';
import type { SleepSchedule } from '../types';
import { applyNativePlan } from '@native/alarm';
import { hueHttpPort } from '@features/lights/services/hue';
import { sameBridgeId, type HueBridgeRecord, type SavedTarget } from '@features/lights/types';

import type { NativeLightPlan, NativeTarget } from '@native/types';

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

/**
 * Translate user selections to a self-contained background plan. Android needs device addresses
 * and sealed credentials when React is not running.
 */
export function buildNativePlan(
  schedule: SleepSchedule,
  ramp: LightRampSettings,
  targets: SavedTarget[],
  bridges: HueBridgeRecord[],
): NativeLightPlan {
  return {
    enabled: ramp.enabled,
    lightsEnabled: ramp.lightsEnabled,
    alarmTone: ramp.alarmTone.id,
    alarmVolume: ramp.alarmVolume,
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

// One synchronization at a time. Subsequent requests share a fresh read after
// the previous write finishes. An older response cannot overwrite a newer plan.
let queued: Promise<void> | null = null;
let tail: Promise<void> = Promise.resolve();
const listeners = new Set<(failed: boolean) => void>();

export function watchPlan(listener: (failed: boolean) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function syncNativePlan(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (queued) return queued;
  queued = tail.then(async () => {
    queued = null;
    const [schedule, ramp, targets, bridges] = await readPlanInputs();
    await applyNativePlan(buildNativePlan(schedule, ramp, targets, bridges));
  });
  const notify = (failed: boolean) => listeners.forEach((fn) => fn(failed));
  tail = queued.then(
    () => notify(false),
    () => notify(true),
  );
  return queued;
}

/** Background callers rely on watchPlan for error presentation. Test and Nap await syncNativePlan directly. */
export function requestPlanSync() {
  void syncNativePlan().catch(() => undefined);
}
