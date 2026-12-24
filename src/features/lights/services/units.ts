import {
  sameBridgeId,
  type HueBridgeRecord,
  type LightPatch,
  type LightSnapshot,
  type SavedTarget,
} from '../types';

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Elgato and Hue both store white balance as mireds (1_000_000 / kelvin). */
export function miredToKelvin(mired: number): number | null {
  if (!Number.isFinite(mired) || mired <= 0) return null;
  return Math.round(1_000_000 / mired);
}

export function kelvinToMired(kelvin: number, min: number, max: number): number {
  if (!Number.isFinite(kelvin) || kelvin <= 0) return min;
  return Math.max(min, Math.min(max, Math.round(1_000_000 / kelvin)));
}

export function temperatureLimits(kind: SavedTarget['kind']): { min: number; max: number } {
  if (kind === 'elgato') return { min: 2900, max: 7000 };
  return { min: 2000, max: 6500 };
}

/** The nearest white balance this light can actually produce. */
export function closestKelvin(kelvin: number, kind: SavedTarget['kind']): number {
  const { min, max } = temperatureLimits(kind);
  return Math.max(min, Math.min(max, kelvin));
}

export function combinedTemperatureLimits(targets: SavedTarget[]): { min: number; max: number } {
  if (targets.length === 0) return { min: 2000, max: 7000 };
  const ranges = targets.map((target) => temperatureLimits(target.kind));
  return {
    min: Math.min(...ranges.map((range) => range.min)),
    max: Math.max(...ranges.map((range) => range.max)),
  };
}

export function hueBrightnessToPercent(bri: number): number {
  if (!Number.isFinite(bri)) return 0;
  return clampPercent((bri / 254) * 100);
}

export function percentToHueBrightness(percent: number): number {
  const clamped = Math.max(1, Math.min(100, Math.round(percent)));
  return Math.max(1, Math.min(254, Math.round((clamped / 100) * 254)));
}

export function applyPatch(snapshot: LightSnapshot, patch: LightPatch): LightSnapshot {
  const turningOn = patch.brightness !== undefined || patch.kelvin !== undefined ? true : patch.on;
  return {
    ...snapshot,
    on: turningOn ?? snapshot.on,
    brightness: patch.brightness ?? snapshot.brightness,
    kelvin: patch.kelvin ?? snapshot.kelvin,
    temperatureMixed: patch.kelvin !== undefined ? false : snapshot.temperatureMixed,
    reachable: true,
  };
}

export function combineLightSnapshots(snapshots: LightSnapshot[]): LightSnapshot {
  if (snapshots.length === 0) {
    return { on: false, brightness: 0, kelvin: null, temperatureMixed: false, reachable: false };
  }

  const reachable = snapshots.filter((snapshot) => snapshot.reachable);
  const source = reachable.length > 0 ? reachable : snapshots;
  const lit = source.filter((snapshot) => snapshot.on);
  const brightnessValues = (lit.length > 0 ? lit : source).map((snapshot) => snapshot.brightness);
  const brightness = Math.round(brightnessValues.reduce((sum, value) => sum + value, 0) / brightnessValues.length);

  const kelvins = source.map((snapshot) => snapshot.kelvin).filter((value): value is number => value != null);
  let kelvin: number | null = null;
  let temperatureMixed = false;
  if (kelvins.length > 0 && kelvins.length < source.length) {
    temperatureMixed = true;
  } else if (kelvins.length > 0) {
    const low = Math.min(...kelvins);
    const high = Math.max(...kelvins);
    if (high - low > 150) temperatureMixed = true;
    else kelvin = Math.round(kelvins.reduce((sum, value) => sum + value, 0) / kelvins.length);
  }

  return {
    on: source.some((snapshot) => snapshot.on),
    brightness,
    kelvin,
    temperatureMixed,
    reachable: reachable.length > 0,
  };
}

export function formatSnapshot(snapshot: LightSnapshot): string {
  if (!snapshot.reachable) return 'Unreachable';
  const parts = [snapshot.on ? 'On' : 'Off', `${snapshot.brightness}%`];
  if (snapshot.temperatureMixed) parts.push('Mixed');
  else if (snapshot.kelvin != null) parts.push(`${snapshot.kelvin} K`);
  return parts.join(' · ');
}

export function describeTarget(target: SavedTarget, bridges: HueBridgeRecord[]): string {
  if (target.kind === 'elgato') {
    return `${target.model ?? 'Elgato Key Light'} · ${target.ip}`;
  }

  const bridge = bridges.find((item) => sameBridgeId(item.id, target.bridgeId));
  const where = bridge?.name ?? 'Hue Bridge';
  if (target.kind === 'hue-room') {
    return `${target.groupKind === 'zone' ? 'Hue zone' : 'Hue room'} · ${where}`;
  }

  const count = target.lightIds.length;
  return `${count} Hue ${count === 1 ? 'light' : 'lights'} · ${where}`;
}
