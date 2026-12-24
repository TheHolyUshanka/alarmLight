/** Decode untrusted JSON only at the storage boundary. Preserve legacy IP-only lights
 * and use per-field defaults so an old or malformed setting cannot reset the others. */
import config from '@shared/alarmConfig.json';
import type { HueBridgeRecord, SavedTarget } from '@features/lights/types';
import { isValidSchedule } from '@features/alarm/utils/sleepLimits';
import {
  DEFAULT_LIGHT_RAMP,
  DEFAULT_SLEEP_SCHEDULE,
  MAX_RAMP_MINUTES,
  MIN_RAMP_MINUTES,
  type LightRampSettings,
} from '@features/alarm/rampSettings';
import type { HomeCity } from '@features/alarm/homeCity';
import type { SleepSchedule } from '@features/alarm/types';
import { wrapMinutes } from '@shared/utils/time';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readList(raw: string | null): unknown[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseTarget(value: unknown): SavedTarget | null {
  if (!isRecord(value)) return null;

  if (
    value.kind === 'elgato' &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.ip === 'string'
  ) {
    return {
      id: value.id,
      kind: 'elgato',
      name: value.name,
      ip: value.ip,
      port: typeof value.port === 'number' ? value.port : 9123,
      serialNumber: typeof value.serialNumber === 'string' ? value.serialNumber : null,
      model: typeof value.model === 'string' ? value.model : null,
    };
  }

  if (value.kind === undefined && typeof value.ip === 'string' && typeof value.name === 'string') {
    return {
      id: value.ip,
      kind: 'elgato',
      name: value.name,
      ip: value.ip,
      port: 9123,
      serialNumber: null,
      model: null,
    };
  }

  if (
    value.kind === 'hue-room' &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.bridgeId === 'string' &&
    typeof value.groupId === 'string'
  ) {
    return {
      id: value.id,
      kind: 'hue-room',
      name: value.name,
      bridgeId: value.bridgeId,
      groupId: value.groupId,
      groupKind: value.groupKind === 'zone' ? 'zone' : 'room',
    };
  }

  if (
    value.kind === 'hue-selection' &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.bridgeId === 'string' &&
    Array.isArray(value.lightIds)
  ) {
    const lightIds = value.lightIds.filter((id): id is string => typeof id === 'string');
    if (lightIds.length === 0) return null;
    return { id: value.id, kind: 'hue-selection', name: value.name, bridgeId: value.bridgeId, lightIds };
  }

  return null;
}

export function parseBridge(value: unknown): HueBridgeRecord | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || typeof value.ip !== 'string' || typeof value.username !== 'string')
    return null;
  return {
    id: value.id,
    name: typeof value.name === 'string' && value.name.trim() ? value.name : 'Hue Bridge',
    ip: value.ip,
    port: typeof value.port === 'number' ? value.port : 80,
    username: value.username,
  };
}

export function parseHomeCity(value: unknown): HomeCity | null {
  if (!isRecord(value)) return null;
  const { name, country, latitude, longitude, timeZone } = value;
  if (typeof name !== 'string' || name.trim() === '') return null;
  if (typeof country !== 'string' || country.trim() === '') return null;
  if (typeof latitude !== 'number' || !Number.isFinite(latitude)) return null;
  if (typeof longitude !== 'number' || !Number.isFinite(longitude)) return null;
  if (typeof timeZone !== 'string' || timeZone.trim() === '') return null;
  return { name, country, latitude, longitude, timeZone };
}

function parseMinute(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return wrapMinutes(Math.round(value));
}

export function parseSchedule(value: unknown): SleepSchedule {
  if (!isRecord(value)) return DEFAULT_SLEEP_SCHEDULE;
  const schedule = {
    bedtime: parseMinute(value.bedtime, DEFAULT_SLEEP_SCHEDULE.bedtime),
    wakeUp: parseMinute(value.wakeUp, DEFAULT_SLEEP_SCHEDULE.wakeUp),
  };
  return isValidSchedule(schedule) ? schedule : DEFAULT_SLEEP_SCHEDULE;
}

function parseDuration(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(MIN_RAMP_MINUTES, Math.min(MAX_RAMP_MINUTES, Math.round(value)));
}

function parseBrightness(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(config.MIN_BRIGHTNESS, Math.min(config.MAX_BRIGHTNESS, Math.round(value)));
}

function parseTargetIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0))];
}

export function parseRamp(value: unknown): LightRampSettings {
  if (!isRecord(value)) return DEFAULT_LIGHT_RAMP;
  return {
    alarmTone:
      isRecord(value.alarmTone) &&
      typeof value.alarmTone.id === 'string' &&
      typeof value.alarmTone.title === 'string' &&
      value.alarmTone.title.trim() &&
      (value.alarmTone.id === 'default' ||
        /^content:\/\/media\/internal\/audio\/media\/\d+$/.test(value.alarmTone.id))
        ? { id: value.alarmTone.id, title: value.alarmTone.title }
        : DEFAULT_LIGHT_RAMP.alarmTone,
    enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_LIGHT_RAMP.enabled,
    lightsEnabled:
      typeof value.lightsEnabled === 'boolean' ? value.lightsEnabled : DEFAULT_LIGHT_RAMP.lightsEnabled,
    alarmVolume:
      typeof value.alarmVolume === 'number' && Number.isFinite(value.alarmVolume)
        ? Math.max(0, Math.min(100, Math.round(value.alarmVolume)))
        : DEFAULT_LIGHT_RAMP.alarmVolume,
    dimDuration: parseDuration(value.dimDuration, DEFAULT_LIGHT_RAMP.dimDuration),
    brightenDuration: parseDuration(value.brightenDuration, DEFAULT_LIGHT_RAMP.brightenDuration),
    dimStartBrightness: parseBrightness(value.dimStartBrightness, DEFAULT_LIGHT_RAMP.dimStartBrightness),
    dimEndBrightness: parseBrightness(value.dimEndBrightness, DEFAULT_LIGHT_RAMP.dimEndBrightness),
    brightenStartBrightness: parseBrightness(
      value.brightenStartBrightness,
      DEFAULT_LIGHT_RAMP.brightenStartBrightness,
    ),
    brightenEndBrightness: parseBrightness(value.brightenEndBrightness, DEFAULT_LIGHT_RAMP.brightenEndBrightness),
    targetIds: parseTargetIds(value.targetIds),
  };
}
