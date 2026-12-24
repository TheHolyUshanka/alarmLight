import { UserVisibleError } from '@shared/errors';
import type { LightPatch, LightSnapshot } from '../types';
import { clampPercent, kelvinToMired, miredToKelvin } from './units';
import { isRecord, requestJson, stringField } from './http';

const JSON_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

export type ElgatoInfo = {
  name: string;
  productName: string | null;
  serialNumber: string | null;
  features: string[];
};

type ElgatoRaw = {
  on: number;
  brightness: number;
  temperature: number;
};

function elgatoUrl(ip: string, port: number, path: string): string {
  return `http://${ip}:${port}${path}`;
}

export function isElgatoLight(info: ElgatoInfo): boolean {
  if (info.features.length > 0) return info.features.includes('lights');
  if (!info.productName) return true;
  return /light/i.test(info.productName);
}

export async function readElgatoInfo(ip: string, port = 9123): Promise<ElgatoInfo> {
  const body = await requestJson(
    elgatoUrl(ip, port, '/elgato/accessory-info'),
    { headers: { Accept: 'application/json' } },
    3000,
  );
  const record = isRecord(body) ? body : null;
  if (!record) throw new UserVisibleError('The light sent an unexpected response.');

  const features = Array.isArray(record.features)
    ? record.features.filter((item): item is string => typeof item === 'string')
    : [];
  const productName = stringField(record, 'productName');
  const name = stringField(record, 'displayName') ?? productName ?? 'Key Light';

  return {
    name,
    productName,
    serialNumber: stringField(record, 'serialNumber'),
    features,
  };
}

function parseRaw(body: unknown): ElgatoRaw {
  const record = isRecord(body) ? body : null;
  const lights = record && Array.isArray(record.lights) ? record.lights : null;
  const light = lights && isRecord(lights[0]) ? lights[0] : null;
  if (!light || typeof light.on !== 'number' || typeof light.brightness !== 'number') {
    throw new UserVisibleError('The light sent an unexpected response.');
  }
  return {
    on: light.on,
    brightness: light.brightness,
    temperature: typeof light.temperature === 'number' ? light.temperature : 0,
  };
}

function toSnapshot(raw: ElgatoRaw): LightSnapshot {
  return {
    on: raw.on === 1,
    brightness: clampPercent(raw.brightness),
    kelvin: miredToKelvin(raw.temperature),
    temperatureMixed: false,
    reachable: true,
  };
}

export async function readElgatoState(ip: string, port = 9123): Promise<LightSnapshot> {
  const body = await requestJson(elgatoUrl(ip, port, '/elgato/lights'), {
    headers: { Accept: 'application/json' },
  });
  return toSnapshot(parseRaw(body));
}

/** Reads the current color temperature and writes it back, so a power or brightness change leaves it alone. */
export async function writeElgato(ip: string, port: number, patch: LightPatch): Promise<LightSnapshot> {
  const currentBody = await requestJson(elgatoUrl(ip, port, '/elgato/lights'), {
    headers: { Accept: 'application/json' },
  });
  const current = parseRaw(currentBody);
  const next: ElgatoRaw = {
    on: patch.on === undefined ? current.on : patch.on ? 1 : 0,
    brightness: patch.brightness === undefined ? current.brightness : Math.max(1, clampPercent(patch.brightness)),
    temperature: patch.kelvin === undefined ? current.temperature : kelvinToMired(patch.kelvin, 143, 344),
  };
  if (patch.brightness !== undefined || patch.kelvin !== undefined) next.on = 1;
  if (next.on === 1 && next.brightness <= 0) next.brightness = 1;

  const body = await requestJson(elgatoUrl(ip, port, '/elgato/lights'), {
    method: 'PUT',
    headers: JSON_HEADERS,
    body: JSON.stringify({ numberOfLights: 1, lights: [next] }),
  });

  try {
    return toSnapshot(parseRaw(body));
  } catch {
    return toSnapshot(next);
  }
}
