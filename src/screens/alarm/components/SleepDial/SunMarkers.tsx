import { Circle, Defs, G, RadialGradient, Stop } from 'react-native-svg';

import { colors } from '../../../../theme';
import type { MinutesOfDay } from '../../../../utils/time';
import type { SunTimes } from '../../types';
import type { DialLayout } from './dialLayout';
import { minutesToAngle, polarToPoint } from './geometry';

const HALO_SCALE = 1.8;

type SunMarkersProps = {
  layout: DialLayout;
  sunTimes: SunTimes;
};

export function SunMarkers({ layout, sunTimes }: SunMarkersProps) {
  return (
    <G>
      <SunMarker id="sunset" layout={layout} time={sunTimes.sunset} color={colors.sunset} />
      <SunMarker id="sunrise" layout={layout} time={sunTimes.sunrise} color={colors.sunrise} />
    </G>
  );
}

type SunMarkerProps = {
  /** Unique within the dial; used for the halo gradient's SVG id. */
  id: string;
  layout: DialLayout;
  time: MinutesOfDay;
  color: string;
};

function SunMarker({ id, layout, time, color }: SunMarkerProps) {
  const { center, labelRadius, sunMarkerRadius } = layout;
  const point = polarToPoint(center, labelRadius, minutesToAngle(time));
  const haloId = `${id}MarkerHalo`;
  const coreOffset = 1 / HALO_SCALE;

  return (
    <G>
      <Defs>
        <RadialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <Stop offset={coreOffset} stopColor={color} stopOpacity={0.22} />
          <Stop offset={(coreOffset + 1) / 2} stopColor={color} stopOpacity={0.06} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={point.x} cy={point.y} r={sunMarkerRadius * HALO_SCALE} fill={`url(#${haloId})`} />
      <Circle cx={point.x} cy={point.y} r={sunMarkerRadius} fill={color} />
    </G>
  );
}
