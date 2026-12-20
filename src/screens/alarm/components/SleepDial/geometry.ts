// Angles are in radians, measured clockwise from 12 o'clock (00:00 at the top of the dial).
// Functions marked 'worklet' are also called from the drag gesture on the UI thread.

import { HOURS_PER_DAY, MINUTES_PER_DAY, type MinutesOfDay } from '../../../../utils/time';

const FULL_TURN = Math.PI * 2;

export type Point = { x: number; y: number };

export function minutesToAngle(time: MinutesOfDay): number {
  'worklet';
  return (time / MINUTES_PER_DAY) * FULL_TURN;
}

export function durationToSweep(minutes: number): number {
  'worklet';
  return (minutes / MINUTES_PER_DAY) * FULL_TURN;
}

export function polarToPoint(center: number, radius: number, angle: number): Point {
  'worklet';
  return {
    x: center + radius * Math.sin(angle),
    y: center - radius * Math.cos(angle),
  };
}

export function pointToAngle(center: number, point: Point): number {
  'worklet';
  const angle = Math.atan2(point.x - center, center - point.y);
  return angle < 0 ? angle + FULL_TURN : angle;
}

export function angleToNearestHour(angle: number): number {
  'worklet';
  return Math.round((angle / FULL_TURN) * HOURS_PER_DAY) % HOURS_PER_DAY;
}

/** SVG path for a clockwise circular arc. */
export function describeArc(center: number, radius: number, startAngle: number, endAngle: number): string {
  'worklet';
  const start = polarToPoint(center, radius, startAngle);
  const end = polarToPoint(center, radius, endAngle);
  const largeArcFlag = endAngle - startAngle > Math.PI ? 1 : 0;

  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}
