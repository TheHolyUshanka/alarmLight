import { readElgatoState, writeElgato } from './elgato';
import { HueUnauthorizedError, readHueInventory, setHueGroup, setHueLight, type HueGroup, type HueInventory, type HueLight } from './hue';
import { DeviceUnreachableError } from './http';
import type { HueBridgeRecord, LightPatch, LightSnapshot, SavedHueRoom, SavedHueSelection, SavedTarget, TargetStatus } from './types';
import { isHueTarget, sameBridgeId } from './types';
import { applyPatch, combineLightSnapshots } from './units';

function messageFrom(error: unknown, fallback: string): string {
  if (error instanceof HueUnauthorizedError) return 'The Hue Bridge needs to be paired again.';
  if (error instanceof DeviceUnreachableError) return fallback;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function membersOf(lights: HueLight[], ids: string[]): HueLight[] {
  return lights.filter((light) => ids.includes(light.id));
}

export function snapshotForGroup(group: HueGroup, lights: HueLight[]): LightSnapshot {
  return combineLightSnapshots(membersOf(lights, group.lightIds).map((light) => light.snapshot));
}

export function snapshotForSelection(lightIds: string[], lights: HueLight[]): LightSnapshot {
  const members = membersOf(lights, lightIds);
  if (members.length === 0) throw new Error('Those lights are no longer on the bridge.');
  return combineLightSnapshots(members.map((light) => light.snapshot));
}

function snapshotForTarget(target: SavedHueRoom | SavedHueSelection, inventory: HueInventory): LightSnapshot {
  if (target.kind === 'hue-room') {
    const group = inventory.groups.find((item) => item.id === target.groupId);
    if (!group) throw new Error('That room is no longer on the bridge.');
    return snapshotForGroup(group, inventory.lights);
  }
  return snapshotForSelection(target.lightIds, inventory.lights);
}

function bridgeFor(target: SavedHueRoom | SavedHueSelection, bridges: HueBridgeRecord[]): HueBridgeRecord {
  const bridge = bridges.find((item) => sameBridgeId(item.id, target.bridgeId));
  if (!bridge) throw new Error('The Hue Bridge for this light is not paired.');
  return bridge;
}

export async function readTargets(targets: SavedTarget[], bridges: HueBridgeRecord[]): Promise<Record<string, TargetStatus>> {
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
  await Promise.all(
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
          statuses[target.id] = { phase: 'error', message: messageFrom(error, "Can't reach this light.") };
        }
        return;
      }

      const inventory = inventories.get(target.bridgeId.toLowerCase());
      if (!inventory) {
        statuses[target.id] = { phase: 'error', message: "Can't reach the Hue Bridge." };
        return;
      }
      if (inventory instanceof Error) {
        statuses[target.id] = { phase: 'error', message: messageFrom(inventory, "Can't reach the Hue Bridge.") };
        return;
      }
      try {
        statuses[target.id] = { phase: 'ready', snapshot: snapshotForTarget(target, inventory) };
      } catch (error) {
        statuses[target.id] = { phase: 'error', message: messageFrom(error, "Can't reach the Hue Bridge.") };
      }
    }),
  );

  return statuses;
}

export async function writeTarget(target: SavedTarget, bridges: HueBridgeRecord[], patch: LightPatch): Promise<LightSnapshot> {
  if (target.kind === 'elgato') return writeElgato(target.ip, target.port, patch);

  const bridge = bridgeFor(target, bridges);
  if (target.kind === 'hue-room') {
    await setHueGroup(bridge, target.groupId, patch);
  } else {
    const results = await Promise.allSettled(target.lightIds.map((lightId) => setHueLight(bridge, lightId, patch)));
    const failure = results.find((result) => result.status === 'rejected');
    if (failure && failure.status === 'rejected') throw failure.reason;
  }

  const inventory = await readHueInventory(bridge);
  return applyPatch(snapshotForTarget(target, inventory), patch);
}
