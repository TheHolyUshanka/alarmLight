/** Every dial measurement is derived from its size, so the dial scales to any screen. */

/** Ring thickness before it was enlarged, as a fraction of that smaller dial. */
const ORIGINAL_TRACK_RATIO = 0.085;

/**
 * 128px ring on a 1080-wide phone, measured against the original 990px dial.
 * The face keeps that dial's size; the outer dial grows by the added thickness.
 */
const TRACK_PER_INNER = 128 / 990;

/** Outer diameter divided by the original dial diameter. */
export const DIAL_OUTER_GROWTH = 1 + 2 * (TRACK_PER_INNER - ORIGINAL_TRACK_RATIO);

const ARC_WIDTH_RATIO = 0.8;

/** Pressed-handle scale. DialHandle uses the same value so the knob stays inside the dial. */
export const HANDLE_ACTIVE_SCALE = 1.15;

/** Glow stroke width relative to the colored arc. LightArc draws with the same factor. */
export const GLOW_WIDTH_FACTOR = 2.05;

type InnerDial = {
  handleSize: number;
  trackWidth: number;
  faceRadius: number;
  labelRadius: number;
  labelFontSize: number;
  majorDotRadius: number;
  minorDotRadius: number;
  sunMarkerRadius: number;
  timeFontSize: number;
  captionFontSize: number;
};

/** Layout of the dial before the ring grew, at the size the face still uses. */
function innerDial(innerSize: number): InnerDial {
  const center = innerSize / 2;
  const handleSize = Math.round(innerSize * 0.13);
  const trackWidth = innerSize * ORIGINAL_TRACK_RATIO;
  const trackRadius = center - handleSize / 2 - innerSize * 0.01;
  const faceRadius = trackRadius - trackWidth / 2;

  return {
    handleSize,
    trackWidth,
    faceRadius,
    labelRadius: faceRadius - innerSize * 0.045,
    labelFontSize: Math.max(11, innerSize * 0.03),
    majorDotRadius: innerSize * 0.02,
    minorDotRadius: innerSize * 0.009,
    sunMarkerRadius: innerSize * 0.018,
    timeFontSize: innerSize * 0.145,
    captionFontSize: Math.max(11, innerSize * 0.031),
  };
}

export function getDialLayout(size: number) {
  const center = size / 2;
  const inner = innerDial(size / DIAL_OUTER_GROWTH);
  const trackWidth = (size / DIAL_OUTER_GROWTH) * TRACK_PER_INNER;
  const faceRadius = inner.faceRadius;
  const trackRadius = faceRadius + trackWidth / 2;
  // Grow the knobs with the ring so they still stand proud of it, but keep the
  // pressed knob inside the dial.
  const grownHandle = Math.round(inner.handleSize + (trackWidth - inner.trackWidth));
  const fittedHandle = Math.floor(((center - trackRadius) * 2) / HANDLE_ACTIVE_SCALE);
  const handleSize = Math.max(1, Math.min(grownHandle, fittedHandle));

  return {
    size,
    center,
    handleSize,
    handleHitRadius: handleSize * 0.9,
    trackWidth,
    trackRadius,
    faceRadius,
    arcWidth: trackWidth * ARC_WIDTH_RATIO,
    labelRadius: inner.labelRadius,
    labelFontSize: inner.labelFontSize,
    majorDotRadius: inner.majorDotRadius,
    minorDotRadius: inner.minorDotRadius,
    sunMarkerRadius: inner.sunMarkerRadius,
    timeFontSize: inner.timeFontSize,
    captionFontSize: inner.captionFontSize,
  };
}

export type DialLayout = ReturnType<typeof getDialLayout>;
