import { errorMessage, UserVisibleError } from '@shared/errors';
import { readElgatoState, writeElgato } from './elgato';
import {
  readHueInventory,
  setHueGroup,
  setHueLight,
  type HueGroup,
  type HueInventory,
  type HueLight,
} from './hue';
import type {
  HueBridgeRecord,
  LightPatch,
  LightSnapshot,
  SavedHueRoom,
  SavedHueSelection,
  SavedTarget,
  TargetStatus,
} from '../types';
import { isHueTarget, sameBridgeId } from '../types';
import { closestKelvin, combineLightSnapshots } from './units';

function membersOf(lights: HueLight[], ids: string[]): HueLight[] {
  return lights.filter((light) => ids.includes(light.id));
}

export function snapshotForGroup(group: HueGroup, lights: HueLight[]): LightSnapshot {
  return combineLightSnapshots(membersOf(lights, group.lightIds).map((light) => light.snapshot));
}

export function snapshotForSelection(lightIds: string[], lights: HueLight[]): LightSnapshot {
  const members = membersOf(lights, lightIds);
  if (members.length === 0) throw new UserVisibleError('Those lights are no longer on the bridge.');
  return combineLightSnapshots(members.map((light) => light.snapshot));
}

function snapshotForTarget(target: SavedHueRoom | SavedHueSelection, inventory: HueInventory): LightSnapshot {
  if (target.kind === 'hue-room') {
    const group = inventory.groups.find((item) => item.id === target.groupId);
    if (!group) throw new UserVisibleError('That room is no longer on the bridge.');
    return snapshotForGroup(group, inventory.lights);
  }
  return snapshotForSelection(target.lightIds, inventory.lights);
}

function bridgeFor(target: SavedHueRoom | SavedHueSelection, bridges: HueBridgeRecord[]): HueBridgeRecord {
  const bridge = bridges.find((item) => sameBridgeId(item.id, target.bridgeId));
  if (!bridge) throw new UserVisibleError('The Hue Bridge for this light is not paired.');
  return bridge;
}

/**
 * Convert one inventory per Hue bridge into per-target statuses. An unreachable room must not
 * prevent unrelated lights from refreshing.
 */
export async function readTargets(
  targets: SavedTarget[],
  bridges: HueBridgeRecord[],
): Promise<Record<string, TargetStatus>> {
  const statuses: Record<string, TargetStatus> = {};
  const needed = new Map<string, HueBridgeRecord>();

  for (const target of targets) {
    if (!isHueTarget(target)) continue;
    const bridge = bridges.find((item) => sameBridgeId(item.id, target.bridgeId));
    if (!bridge) {
      statuses[target.id] = { phase: 'error', message: 'The Hue Bridge for this light is not paired.' };
      continue;
    }
    needed.set(bridge.id.toLowerCase(), bridge);
  }

  const inventories = new Map<string, HueInventory | Error>();
  const hueReads = Promise.all(
    [...needed.entries()].map(async ([key, bridge]) => {
      try {
        inventories.set(key, await readHueInventory(bridge));
      } catch (error) {
        inventories.set(key, error instanceof Error ? error : new Error("Can't reach the Hue Bridge."));
      }
    }),
  );

  await Promise.all(
    targets.map(async (target) => {
      if (statuses[target.id]) return;
      if (target.kind === 'elgato') {
        try {
          statuses[target.id] = { phase: 'ready', snapshot: await readElgatoState(target.ip, target.port) };
        } catch (error) {
          statuses[target.id] = { phase: 'error', message: errorMessage(error, "Can't reach this light.") };
        }
        return;
      }

      await hueReads;
      const inventory = inventories.get(target.bridgeId.toLowerCase());
      if (!inventory) {
        statuses[target.id] = { phase: 'error', message: "Can't reach the Hue Bridge." };
        return;
      }
      if (inventory instanceof Error) {
        statuses[target.id] = { phase: 'error', message: errorMessage(inventory, "Can't reach the Hue Bridge.") };
        return;
      }
      try {
        statuses[target.id] = { phase: 'ready', snapshot: snapshotForTarget(target, inventory) };
      } catch (error) {
        statuses[target.id] = { phase: 'error', message: errorMessage(error, "Can't reach the Hue Bridge.") };
      }
    }),
  );

  return statuses;
}

function sharedInventoryReader() {
  const reads = new Map<string, Promise<HueInventory>>();
  return (bridge: HueBridgeRecord) => {
    const key = bridge.id.toLowerCase();
    const result = reads.get(key) ?? readHueInventory(bridge);
    reads.set(key, result);
    return result;
  };
}

async function sendTarget(target: SavedTarget, bridges: HueBridgeRecord[], patch: LightPatch) {
  if (target.kind === 'elgato') return writeElgato(target.ip, target.port, patch);

  const bridge = bridgeFor(target, bridges);
  if (target.kind === 'hue-room') {
    await setHueGroup(bridge, target.groupId, patch);
  } else {
    const results = await Promise.allSettled(
      target.lightIds.map((lightId) => setHueLight(bridge, lightId, patch)),
    );
    const failure = results.find((result) => result.status === 'rejected');
    if (failure && failure.status === 'rejected') throw failure.reason;
  }

  return null;
}

export async function writeTarget(
  target: SavedTarget,
  bridges: HueBridgeRecord[],
  patch: LightPatch,
): Promise<LightSnapshot> {
  const snapshot = await sendTarget(target, bridges, patch);
  if (target.kind === 'elgato') return snapshot!;
  const inventory = await readHueInventory(bridgeFor(target, bridges));
  return snapshotForTarget(target, inventory);
}

/** Wait for all writes before reading each affected Hue bridge once. */
export async function writeGroup(targets: SavedTarget[], bridges: HueBridgeRecord[], patch: LightPatch) {
  const results = await Promise.allSettled(
    targets.map((target) =>
      sendTarget(target, bridges, {
        ...patch,
        kelvin: patch.kelvin == null ? undefined : closestKelvin(patch.kelvin, target.kind),
      }),
    ),
  );
  const statuses: Record<string, TargetStatus> = {};
  const read = sharedInventoryReader();
  await Promise.all(
    targets.map(async (target, index) => {
      try {
        const result = results[index];
        if (result.status === 'rejected') throw result.reason;
        const snapshot =
          target.kind === 'elgato'
            ? result.value!
            : snapshotForTarget(target, await read(bridgeFor(target, bridges)));
        statuses[target.id] = { phase: 'ready', snapshot };
      } catch (error) {
        statuses[target.id] = { phase: 'error', message: errorMessage(error, 'Could not change this light.') };
      }
    }),
  );
  return statuses;
}
