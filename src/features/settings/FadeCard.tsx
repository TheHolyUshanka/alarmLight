import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { RangeSlider } from '@shared/components/RangeSlider';
import { fontSizes, settingsSpacing, spacing, colors, fonts } from '@theme';
import { formatClock, wrapMinutes } from '@shared/utils/time';
import { clampRampDurations } from '@features/alarm/utils/lightSchedule';
import {
  formatRampDuration,
  MIN_RAMP_MINUTES,
  MAX_RAMP_MINUTES,
  RAMP_STEP_MINUTES,
  type LightRampSettings,
} from '@features/alarm/rampSettings';
import type { SleepSchedule } from '@features/alarm/types';

type Props = {
  schedule: SleepSchedule;
  ramp: LightRampSettings;
  onChange: (patch: Partial<LightRampSettings>) => void;
};

export function FadeCard({ schedule, ramp, onChange }: Props) {
  const [morning, setMorning] = useState(false);
  const durationKey = morning ? 'brightenDuration' : 'dimDuration';
  const startKey = morning ? 'brightenStartBrightness' : 'dimStartBrightness';
  const endKey = morning ? 'brightenEndBrightness' : 'dimEndBrightness';
  const endTime = morning ? schedule.wakeUp : schedule.bedtime;
  const effective = clampRampDurations(schedule.bedtime, schedule.wakeUp, ramp.dimDuration, ramp.brightenDuration)[
    durationKey
  ];
  const tint = morning ? colors.morningTint : colors.eveningTint;
  const slider = { tint, gradientStart: morning ? colors.morningGradient : colors.eveningGradient };
  const y1 = 57 - ramp[startKey] * 0.52;
  const y2 = 57 - ramp[endKey] * 0.52;

  return (
    <View style={s.card}>
      <View style={s.tabs}>
        {['Evening', 'Morning'].map((name, i) => {
          const selected = morning === (i === 1);
          const color = selected
            ? morning
              ? colors.morningLabel
              : colors.eveningLabel
            : colors.settingsSecondary;
          return (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setMorning(i === 1)}
              style={[s.tab, selected && { backgroundColor: morning ? colors.morningTab : colors.eveningTab }]}
            >
              <Feather name={i ? 'sun' : 'moon'} size={18} color={color} />
              <Text style={{ color, fontFamily: fonts.extraBold, fontSize: fontSizes.button }}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
      <Svg width="100%" height={60} viewBox="0 0 336 61" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="fade" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={tint} stopOpacity={0.32} />
            <Stop offset="1" stopColor={tint} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        {[5, 87, 168, 249, 331].map((x) => (
          <Line key={x} x1={x} x2={x} y1={10} y2={58} stroke={colors.chartGrid} strokeDasharray="2 4" />
        ))}
        <Path d={`M5 ${y1} L331 ${y2} V61 H5 Z`} fill="url(#fade)" />
        <Line x1={5} x2={331} y1={y1} y2={y2} stroke={tint} strokeWidth={2.4} />
        <Circle cx={5} cy={y1} r={4.5} fill={tint} />
        <Circle cx={331} cy={y2} r={4.5} fill={tint} />
      </Svg>
      <View style={s.times}>
        <Text style={s.time}>{formatClock(wrapMinutes(endTime - effective))}</Text>
        <Text style={s.time}>
          {formatClock(endTime)} · {morning ? 'Wake up' : 'Bedtime'}
        </Text>
      </View>
      <View key={durationKey} style={{ gap: spacing.sm }}>
        <RangeSlider
          {...slider}
          label="Duration"
          minimum={MIN_RAMP_MINUTES}
          maximum={MAX_RAMP_MINUTES}
          step={RAMP_STEP_MINUTES}
          format={(n) => (n % 60 ? formatRampDuration(n) : n / 60 + ' hr')}
          value={ramp[durationKey]}
          onCommit={(n) => onChange({ [durationKey]: n })}
        />
        {effective < ramp[durationKey] && (
          <Text style={[s.time, { color: tint }]}>
            Shortened to {formatRampDuration(effective)} to avoid overlapping fades.
          </Text>
        )}
        <RangeSlider
          {...slider}
          label="Start brightness"
          value={ramp[startKey]}
          onCommit={(n) => onChange({ [startKey]: n })}
        />
        <RangeSlider
          {...slider}
          label="End brightness"
          value={ramp[endKey]}
          onCommit={(n) => onChange({ [endKey]: n })}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.settingsCard,
    borderRadius: 21,
    padding: settingsSpacing.card,
    paddingBottom: 13,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.settingsBackground,
    borderRadius: 17,
    padding: spacing.xs,
    marginHorizontal: -4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: settingsSpacing.small,
    minHeight: 40,
    borderRadius: 14,
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: settingsSpacing.handle,
    marginBottom: settingsSpacing.chart,
  },
  time: { color: colors.settingsSecondary, fontFamily: fonts.medium, fontSize: fontSizes.caption },
});
