import { Circle, G } from 'react-native-svg';
import Animated, {
  useAnimatedProps,
  useDerivedValue,
  type DerivedValue,
  type SharedValue,
} from 'react-native-reanimated';

import { colors } from '@theme';
import { HOURS_PER_DAY, MINUTES_PER_HOUR } from '@shared/utils/time';
import { getLightArc, isWithinLightArc, type LightArc } from '@features/alarm/utils/lightSchedule';
import type { DialLayout } from './dialLayout';
import { minutesToAngle, polarToPoint } from './geometry';
import type { HandleTimes } from './useHandleDragGesture';

const MAJOR_HOUR_INTERVAL = 3;
const HOURS = Array.from({ length: HOURS_PER_DAY }, (_, hour) => hour);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type HourDotsProps = {
  layout: DialLayout;
  handleTimes: HandleTimes;
  dimDuration: SharedValue<number>;
  brightenDuration: SharedValue<number>;
};

export function HourDots({ layout, handleTimes, dimDuration, brightenDuration }: HourDotsProps) {
  const arc = useDerivedValue(() => getLightArc(handleTimes.value, dimDuration.value, brightenDuration.value));

  return (
    <G>
      {HOURS.map((hour) => (
        <HourDot key={hour} hour={hour} layout={layout} arc={arc} />
      ))}
    </G>
  );
}

type HourDotProps = {
  hour: number;
  layout: DialLayout;
  arc: DerivedValue<LightArc>;
};

function HourDot({ hour, layout, arc }: HourDotProps) {
  const { center, trackRadius, majorDotRadius, minorDotRadius } = layout;
  const isMajor = hour % MAJOR_HOUR_INTERVAL === 0;
  const point = polarToPoint(center, trackRadius, minutesToAngle(hour * MINUTES_PER_HOUR));

  const animatedProps = useAnimatedProps(() => {
    const isLit = isWithinLightArc(arc.value, hour * MINUTES_PER_HOUR);
    return {
      fill: isLit ? colors.textPrimary : isMajor ? colors.textSecondary : colors.textMuted,
      opacity: isLit ? (isMajor ? 0.75 : 0.6) : isMajor ? 0.85 : 1,
    };
  });

  return (
    <AnimatedCircle
      animatedProps={animatedProps}
      cx={point.x}
      cy={point.y}
      r={isMajor ? majorDotRadius : minorDotRadius}
    />
  );
}
