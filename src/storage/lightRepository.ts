import AsyncStorage from '@react-native-async-storage/async-storage';

import type { HueBridgeRecord, SavedTarget } from '@features/lights/types';
import { serialized, LIGHTS_KEY, BRIDGES_KEY, RAMP_KEY } from './storage';
import { parseTarget, readList } from './validators';
import { getLightRamp } from './alarmRepository';
import { storedBridges } from './bridgeRepository';

export async function getTargets(): Promise<SavedTarget[]> {
  const raw = await AsyncStorage.getItem(LIGHTS_KEY);
  return readList(raw)
    .map(parseTarget)
    .filter((target): target is SavedTarget => target !== null);
}

export function upsertTarget(target: SavedTarget) {
  return serialized(async () => {
    const targets = await getTargets();
    const next = new Map(targets.map((item) => [item.id, item]));
    next.set(target.id, target);
    const saved = [...next.values()];
    await AsyncStorage.setItem(LIGHTS_KEY, JSON.stringify(saved));
    return saved;
  });
}

/** Discovery updates addresses only. Never resurrect removed targets or overwrite newer pairing data. */
export function updateAddresses(targets: SavedTarget[], bridges: HueBridgeRecord[]) {
  return serialized(async () => {
    const entries: [string, string][] = [];
    if (targets.length) {
      const updates = new Map(targets.map((item) => [item.id, item]));
      const next = (await getTargets()).map((item) => {
        const update = updates.get(item.id);
        return item.kind === 'elgato' && update?.kind === 'elgato'
          ? { ...item, ip: update.ip, port: update.port }
          : item;
      });
      entries.push([LIGHTS_KEY, JSON.stringify(next)]);
    }
    if (bridges.length) {
      const updates = new Map(bridges.map((item) => [item.id.toLowerCase(), item]));
      const next = (await storedBridges()).map((item) => {
        const update = updates.get(item.id.toLowerCase());
        return update ? { ...item, ip: update.ip, port: update.port } : item;
      });
      entries.push([BRIDGES_KEY, JSON.stringify(next)]);
    }
    await AsyncStorage.multiSet(entries);
  });
}

/** Remove a light and its alarm membership together, including while discovery is running. */
export function removeTarget(id: string) {
  return serialized(async () => {
    const targets = (await getTargets()).filter((target) => target.id !== id);
    const ramp = await getLightRamp();
    await AsyncStorage.multiSet([
      [LIGHTS_KEY, JSON.stringify(targets)],
      [RAMP_KEY, JSON.stringify({ ...ramp, targetIds: ramp.targetIds.filter((item) => item !== id) })],
    ]);
    return targets;
  });
}
