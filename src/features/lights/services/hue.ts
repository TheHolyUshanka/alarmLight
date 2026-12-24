import { UserVisibleError } from '@shared/errors';
import type { HueBridgeRecord, LightPatch, LightSnapshot } from '../types';
import { hueBrightnessToPercent, kelvinToMired, miredToKelvin, percentToHueBrightness } from './units';
import { isRecord, requestJson, stringField } from './http';

const JSON_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

export class HueLinkButtonError extends Error {
  constructor() {
    super('link button not pressed');
    this.name = 'HueLinkButtonError';
  }
}

export class HueUnauthorizedError extends UserVisibleError {
  constructor() {
    super('The Hue Bridge needs to be paired again.');
    this.name = 'HueUnauthorizedError';
  }
}

export type HueLight = {
  id: string;
  name: string;
  snapshot: LightSnapshot;
};

export type HueGroup = {
  id: string;
  name: string;
  kind: 'room' | 'zone';
  lightIds: string[];
};

export type HueInventory = {
  lights: HueLight[];
  groups: HueGroup[];
};

type HueError = { type: number };

/** Local Hue control is plain HTTP on port 80. Bridges often advertise 443, which speaks HTTPS instead. */
export function hueHttpPort(port?: number): number {
  if (port == null || port === 0 || port === 443) return 80;
  return port;
}

function rootUrl(ip: string, port: number, path: string): string {
  return `http://${ip}:${hueHttpPort(port)}${path}`;
}

function apiUrl(bridge: HueBridgeRecord, path: string): string {
  return `http://${bridge.ip}:${hueHttpPort(bridge.port)}/api/${encodeURIComponent(bridge.username)}/${path}`;
}

function firstEntry(body: unknown): Record<string, unknown> | null {
  if (!Array.isArray(body) || !isRecord(body[0])) return null;
  return body[0];
}

function hueError(body: unknown): HueError | null {
  const entry = firstEntry(body);
  const error = entry && isRecord(entry.error) ? entry.error : null;
  if (!error || typeof error.type !== 'number') return null;
  return {
    type: error.type,
  };
}

function throwHueError(error: HueError): never {
  if (error.type === 1) throw new HueUnauthorizedError();
  if (error.type === 101) throw new HueLinkButtonError();
  throw new UserVisibleError('The Hue Bridge rejected this request.');
}

function hueObject(body: unknown): Record<string, unknown> {
  const error = hueError(body);
  if (error) throwHueError(error);
  if (!isRecord(body)) throw new UserVisibleError('The Hue Bridge sent an unexpected response.');
  return body;
}

function snapshotFromState(state: Record<string, unknown> | null): LightSnapshot {
  if (!state) {
    return { on: false, brightness: 0, kelvin: null, temperatureMixed: false, reachable: false };
  }
  const mode = typeof state.colormode === 'string' ? state.colormode : null;
  const kelvin = typeof state.ct === 'number' && (mode === null || mode === 'ct') ? miredToKelvin(state.ct) : null;
  return {
    on: state.on === true,
    brightness: typeof state.bri === 'number' ? hueBrightnessToPercent(state.bri) : 0,
    kelvin,
    temperatureMixed: false,
    reachable: state.reachable !== false,
  };
}

function hueBody(patch: LightPatch): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (patch.brightness !== undefined) {
    body.on = true;
    body.bri = percentToHueBrightness(patch.brightness);
  } else if (patch.kelvin !== undefined) {
    body.on = true;
  } else if (patch.on !== undefined) {
    body.on = patch.on;
  }
  if (patch.kelvin !== undefined) {
    body.ct = kelvinToMired(patch.kelvin, 153, 500);
  }
  return body;
}

export async function readHueBridge(ip: string, port = 80): Promise<{ id: string; name: string }> {
  const body = await requestJson(
    rootUrl(ip, port, '/api/config'),
    { headers: { Accept: 'application/json' } },
    3000,
  );
  const error = hueError(body);
  if (error) throwHueError(error);
  const record = isRecord(body) ? body : null;
  const id = record ? stringField(record, 'bridgeid') : null;
  if (!record || !id) throw new UserVisibleError('That address did not respond as a Hue Bridge.');
  return { id, name: stringField(record, 'name') ?? 'Hue Bridge' };
}

export async function createHueUser(ip: string, port: number, signal?: AbortSignal): Promise<string> {
  const body = await requestJson(
    rootUrl(ip, port, '/api'),
    {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ devicetype: 'alarmlight#phone' }),
      signal,
    },
    4000,
  );
  const entry = firstEntry(body);
  const success = entry && isRecord(entry.success) ? entry.success : null;
  if (success && typeof success.username === 'string') return success.username;
  const error = hueError(body);
  if (error) throwHueError(error);
  throw new UserVisibleError('The Hue Bridge did not return a key.');
}

export async function readHueInventory(bridge: HueBridgeRecord): Promise<HueInventory> {
  const [lightsBody, groupsBody] = await Promise.all([
    requestJson(apiUrl(bridge, 'lights'), { headers: { Accept: 'application/json' } }),
    requestJson(apiUrl(bridge, 'groups'), { headers: { Accept: 'application/json' } }),
  ]);

  const lights = Object.entries(hueObject(lightsBody))
    .map(([id, value]) => {
      const record = isRecord(value) ? value : null;
      if (!record) return null;
      const light: HueLight = {
        id,
        name: stringField(record, 'name') ?? `Light ${id}`,
        snapshot: snapshotFromState(isRecord(record.state) ? record.state : null),
      };
      return light;
    })
    .filter((light): light is HueLight => light !== null)
    .sort((left, right) => left.name.localeCompare(right.name));

  const groups = Object.entries(hueObject(groupsBody))
    .map(([id, value]) => {
      const record = isRecord(value) ? value : null;
      const type = record ? stringField(record, 'type')?.toLowerCase() : null;
      const kind = type === 'zone' ? 'zone' : type === 'room' ? 'room' : null;
      if (!record || !kind) return null;
      const lightIds = Array.isArray(record.lights)
        ? record.lights.filter((lightId): lightId is string => typeof lightId === 'string')
        : [];
      const group: HueGroup = {
        id,
        name: stringField(record, 'name') ?? (kind === 'zone' ? `Zone ${id}` : `Room ${id}`),
        kind,
        lightIds,
      };
      return group;
    })
    .filter((group): group is HueGroup => group !== null)
    .sort((left, right) => left.name.localeCompare(right.name));

  return { lights, groups };
}

async function putHue(bridge: HueBridgeRecord, path: string, patch: LightPatch): Promise<void> {
  const body = await requestJson(apiUrl(bridge, path), {
    method: 'PUT',
    headers: JSON_HEADERS,
    body: JSON.stringify(hueBody(patch)),
  });
  const error = hueError(body);
  if (error) throwHueError(error);
}

export function setHueLight(bridge: HueBridgeRecord, lightId: string, patch: LightPatch): Promise<void> {
  return putHue(bridge, `lights/${lightId}/state`, patch);
}

export function setHueGroup(bridge: HueBridgeRecord, groupId: string, patch: LightPatch): Promise<void> {
  return putHue(bridge, `groups/${groupId}/action`, patch);
}
