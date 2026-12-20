import { Circle, Defs, G, LinearGradient, Mask, RadialGradient, Stop } from 'react-native-svg';
import Animated, { useAnimatedProps, useDerivedValue, type DerivedValue, type SharedValue } from 'react-native-reanimated';

import { lightArcColors } from '../../../../theme';
import { sampleGradient } from '../../../../utils/color';
import { MINUTES_PER_DAY } from '../../../../utils/time';
import { getLightArc } from '../../lightSchedule';
import type { SleepSchedule } from '../../types';
import { GLOW_WIDTH_FACTOR, type DialLayout } from './dialLayout';
import { minutesToAngle, polarToPoint } from './geometry';
import type { HandleTimes } from './useHandleDragGesture';

// Dashed circles, not arc paths. Rebuilding path data for every slice forced Android to retessellate
// the dial on each hour, which is what made the handle lag behind the finger.
const SEGMENT_COUNT = 64;
const SEGMENT_INDEXES = Array.from({ length: SEGMENT_COUNT }, (_, index) => index);
// Extra length so neighboring slices overlap. Without it, the flat ends of each dash read as a seam.
const SEGMENT_OVERLAP = 0.02;

const GLOW_MASK_ID = 'lightArcGlowMask';
const GLOW_FADE_ID = 'lightArcGlowFade';

/** Glow opacity directly beside the arc, and halfway out to the glow's edge. */
const GLOW_CORE_INTENSITY = 0.32;
const GLOW_MID_INTENSITY = 0.1;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

type GlowProfile = {
  halfArc: number;
  midGlow: number;
  halfGlow: number;
};

type SlicePaint = {
  dash: string;
  offset: number;
  stroke: string;
};

type ArcPaint = {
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

function getGlowProfile(arcWidth: number): GlowProfile {
  const halfArc = arcWidth / 2;
  const halfGlow = (arcWidth * GLOW_WIDTH_FACTOR) / 2;
  return { halfArc, halfGlow, midGlow: (halfArc + halfGlow) / 2 };
}

function toGray(intensity: number): string {
  const channel = Math.round(intensity * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${channel}${channel}${channel}`;
}

/**
 * Circle strokes start at 3 o'clock and run clockwise. The dial's 0 is 12 o'clock, a quarter turn
 * earlier, so each slice's dash is shifted by three quarters of the circumference.
 */
function buildArcPaint(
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

type LightArcProps = {
  layout: DialLayout;
  handleTimes: HandleTimes;
  dimDuration: SharedValue<number>;
  brightenDuration: SharedValue<number>;
};

export function LightArc({ layout, handleTimes, dimDuration, brightenDuration }: LightArcProps) {
  const { arcWidth, trackRadius } = layout;
  const profile = getGlowProfile(arcWidth);
  const arcPaint = useDerivedValue(() =>
    buildArcPaint(handleTimes.value, trackRadius, dimDuration.value, brightenDuration.value),
  );

  return (
    <G>
      <GlowFadeMask layout={layout} profile={profile} />
      <G mask={`url(#${GLOW_MASK_ID})`}>
        <GlowStroke layout={layout} arcPaint={arcPaint} width={profile.halfGlow * 2} />
        <GlowEndCap id="glowStart" layout={layout} arcPaint={arcPaint} edge="start" />
        <GlowEndCap id="glowEnd" layout={layout} arcPaint={arcPaint} edge="end" />
      </G>

      {/* Behind the slices, so only the round tip past the flat end of the stroke shows. */}
      <ArcEnd layout={layout} arcPaint={arcPaint} />
      <DimStartCap layout={layout} arcPaint={arcPaint} />

      {SEGMENT_INDEXES.map((index) => (
        <ArcSlice key={index} index={index} layout={layout} arcPaint={arcPaint} width={arcWidth} />
      ))}
    </G>
  );
}

type ArcSliceProps = {
  index: number;
  layout: DialLayout;
  arcPaint: DerivedValue<ArcPaint>;
  width: number;
};

function ArcSlice({ index, layout, arcPaint, width }: ArcSliceProps) {
  const { center, trackRadius } = layout;
  const animatedProps = useAnimatedProps(() => {
    const slice = arcPaint.value.slices[index];
    return {
      strokeDasharray: slice.dash,
      strokeDashoffset: slice.offset,
      stroke: slice.stroke,
    };
  });

  return (
    <AnimatedCircle
      animatedProps={animatedProps}
      cx={center}
      cy={center}
      r={trackRadius}
      strokeWidth={width}
      fill="none"
    />
  );
}

type GlowStrokeProps = {
  layout: DialLayout;
  arcPaint: DerivedValue<ArcPaint>;
  width: number;
};

/** A single soft stroke. Sliced colors here showed up as hard bands across the wide glow. */
function GlowStroke({ layout, arcPaint, width }: GlowStrokeProps) {
  const { center, trackRadius } = layout;
  const animatedProps = useAnimatedProps(() => {
    const paint = arcPaint.value;
    return {
      strokeDasharray: paint.glowDash,
      strokeDashoffset: paint.glowOffset,
    };
  });

  return (
    <AnimatedCircle
      animatedProps={animatedProps}
      cx={center}
      cy={center}
      r={trackRadius}
      stroke={lightArcColors.night}
      strokeWidth={width}
      strokeLinecap="round"
      fill="none"
    />
  );
}

type GlowFadeMaskProps = {
  layout: DialLayout;
  profile: GlowProfile;
};

/**
 * A ring-shaped mask that is brightest along the arc and fades out on both sides, giving the glow a soft edge.
 * Android derives mask alpha from luminance only, so the fade uses shades of gray instead of stop opacity.
 */
function GlowFadeMask({ layout, profile }: GlowFadeMaskProps) {
  const { center, size, trackRadius } = layout;
  const { halfArc, midGlow, halfGlow } = profile;
  const outerRadius = trackRadius + halfGlow;
  const offsetAt = (radius: number) => Math.min(Math.max(radius / outerRadius, 0), 1);

  return (
    <Defs>
      <RadialGradient id={GLOW_FADE_ID} gradientUnits="userSpaceOnUse" cx={center} cy={center} r={outerRadius}>
        <Stop offset={0} stopColor={toGray(0)} />
        <Stop offset={offsetAt(trackRadius - halfGlow)} stopColor={toGray(0)} />
        <Stop offset={offsetAt(trackRadius - midGlow)} stopColor={toGray(GLOW_MID_INTENSITY)} />
        <Stop offset={offsetAt(trackRadius - halfArc)} stopColor={toGray(GLOW_CORE_INTENSITY)} />
        <Stop offset={offsetAt(trackRadius + halfArc)} stopColor={toGray(GLOW_CORE_INTENSITY)} />
        <Stop offset={offsetAt(trackRadius + midGlow)} stopColor={toGray(GLOW_MID_INTENSITY)} />
        <Stop offset={1} stopColor={toGray(0)} />
      </RadialGradient>
      <Mask id={GLOW_MASK_ID} maskUnits="userSpaceOnUse" x={0} y={0} width={size} height={size}>
        <Circle cx={center} cy={center} r={outerRadius} fill={`url(#${GLOW_FADE_ID})`} />
      </Mask>
    </Defs>
  );
}

type GlowEndCapProps = {
  /** Unique within the dial; used for SVG ids. */
  id: string;
  layout: DialLayout;
  arcPaint: DerivedValue<ArcPaint>;
  edge: 'start' | 'end';
};

/**
 * Orange glow at one end. It eases in along the arc, stays bright around the rounded tip, then fades.
 */
function GlowEndCap({ id, layout, arcPaint, edge }: GlowEndCapProps) {
  const { center, trackRadius, size } = layout;
  const direction = edge === 'start' ? -1 : 1;
  const color = edge === 'start' ? lightArcColors.dimStart : lightArcColors.wake;

  const circleProps = useAnimatedProps(() => {
    const paint = arcPaint.value;
    const angle = minutesToAngle(edge === 'start' ? paint.start : paint.start + paint.duration);
    const point = polarToPoint(center, trackRadius, angle);
    const blend = edge === 'start' ? paint.startBlend : paint.endBlend;
    return { cx: point.x, cy: point.y, r: blend };
  });

  const gradientProps = useAnimatedProps(() => {
    const paint = arcPaint.value;
    const angle = minutesToAngle(edge === 'start' ? paint.start : paint.start + paint.duration);
    const point = polarToPoint(center, trackRadius, angle);
    const blend = edge === 'start' ? paint.startBlend : paint.endBlend;
    const outwardX = Math.cos(angle) * direction;
    const outwardY = Math.sin(angle) * direction;
    // 72% of the gradient is the ease-in up to the tip. The rest stays bright across the
    // rounded cap, then fades, so the glow does not stop on a line before the round end.
    const pastTip = (blend * 0.28) / 0.72;
    return {
      x1: point.x - outwardX * blend,
      y1: point.y - outwardY * blend,
      x2: point.x + outwardX * pastTip,
      y2: point.y + outwardY * pastTip,
    };
  });

  const fadeId = `${id}Fade`;
  const maskId = `${id}Mask`;

  return (
    <G>
      <Defs>
        <AnimatedLinearGradient id={fadeId} animatedProps={gradientProps} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={toGray(0)} />
          <Stop offset={0.4} stopColor={toGray(GLOW_MID_INTENSITY)} />
          <Stop offset={0.72} stopColor={toGray(GLOW_CORE_INTENSITY)} />
          <Stop offset={0.9} stopColor={toGray(GLOW_CORE_INTENSITY)} />
          <Stop offset={1} stopColor={toGray(0)} />
        </AnimatedLinearGradient>
        <Mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={size} height={size}>
          <AnimatedCircle animatedProps={circleProps} fill={`url(#${fadeId})`} />
        </Mask>
      </Defs>
      <AnimatedCircle animatedProps={circleProps} fill={color} mask={`url(#${maskId})`} />
    </G>
  );
}

/** Caps the wake-up end of the solid arc so it stays rounded while the handle moves. */
function ArcEnd({ layout, arcPaint }: { layout: DialLayout; arcPaint: DerivedValue<ArcPaint> }) {
  const { center, trackRadius, arcWidth } = layout;
  const animatedProps = useAnimatedProps(() => {
    const { start, duration } = arcPaint.value;
    const point = polarToPoint(center, trackRadius, minutesToAngle(start + duration));
    return { cx: point.x, cy: point.y };
  });

  return <AnimatedCircle animatedProps={animatedProps} r={arcWidth / 2} fill={lightArcColors.wake} />;
}

/** Round tip at the start, drawn under the stroke so its back edge does not cut across the blend. */
function DimStartCap({ layout, arcPaint }: { layout: DialLayout; arcPaint: DerivedValue<ArcPaint> }) {
  const { center, trackRadius, arcWidth } = layout;
  const animatedProps = useAnimatedProps(() => {
    const point = polarToPoint(center, trackRadius, minutesToAngle(arcPaint.value.start));
    return { cx: point.x, cy: point.y };
  });

  return <AnimatedCircle animatedProps={animatedProps} r={arcWidth / 2} fill={lightArcColors.dimStart} />;
}

/** Highlight on the dim-start tip. The round body sits under the stroke. */
export function DimStartKnob({ layout, handleTimes, dimDuration, brightenDuration }: LightArcProps) {
  const { center, trackRadius, arcWidth } = layout;
  const animatedProps = useAnimatedProps(() => {
    const arc = getLightArc(handleTimes.value, dimDuration.value, brightenDuration.value);
    const point = polarToPoint(center, trackRadius, minutesToAngle(arc.start));
    return { cx: point.x, cy: point.y };
  });

  return <AnimatedCircle animatedProps={animatedProps} r={arcWidth * 0.28} fill={lightArcColors.dimStartHighlight} />;
}
