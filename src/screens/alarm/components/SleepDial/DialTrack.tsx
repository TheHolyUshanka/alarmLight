import { Circle, Defs, G, RadialGradient, Stop } from 'react-native-svg';

import { colors } from '../../../../theme';
import type { DialLayout } from './dialLayout';

type DialTrackProps = {
  layout: DialLayout;
};

export function DialTrack({ layout }: DialTrackProps) {
  const { center, trackRadius, trackWidth, faceRadius } = layout;

  return (
    <G>
      <Defs>
        <RadialGradient id="dialFace" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={colors.surface} />
          <Stop offset="1" stopColor={colors.background} />
        </RadialGradient>
      </Defs>
      <Circle
        cx={center}
        cy={center}
        r={trackRadius + trackWidth / 2}
        fill={colors.track}
        stroke={colors.border}
        strokeWidth={1}
      />
      <Circle cx={center} cy={center} r={faceRadius} fill="url(#dialFace)" />
    </G>
  );
}
