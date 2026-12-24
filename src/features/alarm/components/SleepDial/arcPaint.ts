import { sampleGradient } from '@shared/utils/color';
import { MINUTES_PER_DAY } from '@shared/utils/time';
import { getLightArc } from '@features/alarm/utils/lightSchedule';
import type { SleepSchedule } from '@features/alarm/types';
import { GLOW_WIDTH_FACTOR } from './dialLayout';
// Dashed circles, not arc paths. Rebuilding path data for every slice forced Android to retessellate
// the dial on each hour, which is what made the handle lag behind the finger.
const SEGMENT_COUNT = 64;
export const SEGMENT_INDEXES = Array.from({ length: SEGMENT_COUNT }, (_, index) => index);
// Extra length so neighboring slices overlap. Without it, the flat ends of each dash read as a seam.
const SEGMENT_OVERLAP = 0.02;

export type GlowProfile = {
  halfArc: number;
  midGlow: number;
  halfGlow: number;
};

type SlicePaint = {
  dash: string;
  offset: number;
  stroke: string;
};

export type ArcPaint = {
  start: number;
  duration: number;
  /** One dash for the whole arc, used by the glow so it has no seams between color slices. */
  glowDash: string;
  glowOffset: number;
  /** How far back from each end the orange glow fades in, in pixels along the arc. */
  startBlend: number;
  endBlend: number;
  slices: SlicePaint[];
};

export function getGlowProfile(arcWidth: number): GlowProfile {
  const halfArc = arcWidth / 2;
  const halfGlow = (arcWidth * GLOW_WIDTH_FACTOR) / 2;
  return { halfArc, halfGlow, midGlow: (halfArc + halfGlow) / 2 };
}

export function toGray(intensity: number): string {
  const channel = Math.round(intensity * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${channel}${channel}${channel}`;
}

/**
 * Circle strokes start at 3 o'clock and run clockwise. The dial's 0 is 12 o'clock, a quarter turn
 * earlier, so each slice's dash is shifted by three quarters of the circumference.
 */
export function buildArcPaint(
  times: SleepSchedule,
  trackRadius: number,
  dimDuration: number,
  brightenDuration: number,
): ArcPaint {
  'worklet';
  const arc = getLightArc(times, dimDuration, brightenDuration);
  const circumference = 2 * Math.PI * trackRadius;
  const arcLength = (arc.duration / MINUTES_PER_DAY) * circumference;
  const step = arcLength / SEGMENT_COUNT;
  const pathStart = ((arc.start / MINUTES_PER_DAY + 0.75) % 1) * circumference;
  const overlap = Math.min(trackRadius * SEGMENT_OVERLAP, step * 0.45);
  const slices: SlicePaint[] = [];

  for (let index = 0; index < SEGMENT_COUNT; index += 1) {
    const length = step + (index === SEGMENT_COUNT - 1 ? 0 : overlap);
    slices.push({
      dash: `${length} ${Math.max(circumference - length, 0)}`,
      offset: -(pathStart + step * index),
      stroke: sampleGradient(arc.stops, (index + 0.5) / SEGMENT_COUNT),
    });
  }

  const { dimFraction, wakeFraction } = arc;

  return {
    start: arc.start,
    duration: arc.duration,
    glowDash: `${arcLength} ${Math.max(circumference - arcLength, 0)}`,
    glowOffset: -pathStart,
    startBlend: Math.max(dimFraction * arcLength, trackRadius * 0.22),
    endBlend: Math.max(wakeFraction * arcLength, trackRadius * 0.22),
    slices,
  };
}
