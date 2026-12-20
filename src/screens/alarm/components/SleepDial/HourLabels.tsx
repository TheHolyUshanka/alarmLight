import { StyleSheet, Text } from 'react-native';

import { colors, fonts } from '../../../../theme';
import { padTwoDigits, toMinutesOfDay } from '../../../../utils/time';
import type { DialLayout } from './dialLayout';
import { minutesToAngle, polarToPoint } from './geometry';

const LABELED_HOURS = [0, 3, 6, 9, 12, 15, 18, 21];

type HourLabelsProps = {
  layout: DialLayout;
};

export function HourLabels({ layout }: HourLabelsProps) {
  const { center, labelRadius, labelFontSize } = layout;
  const width = labelFontSize * 2.4;
  const height = labelFontSize * 1.4;

  return LABELED_HOURS.map((hour) => {
    const point = polarToPoint(center, labelRadius, minutesToAngle(toMinutesOfDay(hour)));

    return (
      <Text
        key={hour}
        pointerEvents="none"
        style={[
          styles.label,
          {
            left: point.x - width / 2,
            top: point.y - height / 2,
            width,
            lineHeight: height,
            fontSize: labelFontSize,
          },
        ]}
      >
        {padTwoDigits(hour)}
      </Text>
    );
  });
}

const styles = StyleSheet.create({
  label: {
    position: 'absolute',
    textAlign: 'center',
    fontFamily: fonts.semiBold,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
});
