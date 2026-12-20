export type ColorStop = {
  /** Position along the gradient, from 0 to 1. Stops must be in ascending order. */
  offset: number;
  /** Hex color in `#RRGGBB` format. */
  color: string;
};

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  'worklet';
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex(rgb: Rgb): string {
  'worklet';
  return `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

/** Returns the interpolated color at `progress` (0–1) along a list of color stops. */
export function sampleGradient(stops: ColorStop[], progress: number): string {
  'worklet';
  const t = Math.min(Math.max(progress, 0), 1);
  const nextIndex = stops.findIndex((stop) => stop.offset >= t);

  if (nextIndex === -1) return stops[stops.length - 1].color;
  if (nextIndex === 0) return stops[0].color;

  const from = stops[nextIndex - 1];
  const to = stops[nextIndex];
  const span = to.offset - from.offset;
  const localProgress = span === 0 ? 1 : (t - from.offset) / span;

  const fromRgb = hexToRgb(from.color);
  const toRgb = hexToRgb(to.color);
  const mix = (index: number) => fromRgb[index] + (toRgb[index] - fromRgb[index]) * localProgress;

  return rgbToHex([mix(0), mix(1), mix(2)]);
}
