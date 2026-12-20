import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';

import { colors, fonts, spacing } from '../../../../theme';
import { formatClock, type MinutesOfDay } from '../../../../utils/time';
import { SCHEDULE_HANDLE_LABELS, type ScheduleHandle, type SleepSchedule } from '../../types';
import type { DialLayout } from './dialLayout';
import type { HandleTimes } from './useHandleDragGesture';

const AnimatedTime = Animated.createAnimatedComponent(TextInput);

type DialCenterProps = {
  layout: DialLayout;
  schedule: SleepSchedule;
  handleTimes: HandleTimes;
  onTimePress: (handle: ScheduleHandle) => void;
};

export function DialCenter({ layout, schedule, handleTimes, onTimePress }: DialCenterProps) {
  return (
    <View style={styles.container} pointerEvents="box-none">
      <TimeReadout
        layout={layout}
        handle="bedtime"
        label={SCHEDULE_HANDLE_LABELS.bedtime}
        time={schedule.bedtime}
        handleTimes={handleTimes}
        onPress={() => onTimePress('bedtime')}
      />
      <View style={[styles.divider, { width: layout.size * 0.14 }]} />
      <TimeReadout
        layout={layout}
        handle="wakeUp"
        label={SCHEDULE_HANDLE_LABELS.wakeUp}
        time={schedule.wakeUp}
        handleTimes={handleTimes}
        onPress={() => onTimePress('wakeUp')}
      />
    </View>
  );
}

type TimeReadoutProps = {
  layout: DialLayout;
  handle: ScheduleHandle;
  label: string;
  time: MinutesOfDay;
  handleTimes: HandleTimes;
  onPress: () => void;
};

function TimeReadout({ layout, handle, label, time, handleTimes, onPress }: TimeReadoutProps) {
  const formattedTime = formatClock(time);
  const animatedProps = useAnimatedProps(() => {
    const text = formatClock(handleTimes.value[handle]);
    return { text, defaultValue: text };
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${formattedTime}`}
      accessibilityHint="Opens minute adjustment"
      style={({ pressed }) => [styles.readout, pressed && styles.readoutPressed]}
    >
      <Text style={[styles.caption, { fontSize: layout.captionFontSize }]}>{label.toUpperCase()}</Text>
      <AnimatedTime
        animatedProps={animatedProps}
        editable={false}
        caretHidden
        pointerEvents="none"
        underlineColorAndroid="transparent"
        style={[styles.time, { fontSize: layout.timeFontSize, height: layout.timeFontSize * 1.15 }]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readout: {
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: spacing.md,
  },
  readoutPressed: {
    opacity: 0.6,
  },
  caption: {
    fontFamily: fonts.semiBold,
    letterSpacing: 1.6,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  time: {
    width: '100%',
    padding: 0,
    textAlign: 'center',
    fontFamily: fonts.extraBold,
    fontVariant: ['tabular-nums'],
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  divider: {
    height: 1,
    marginVertical: spacing.sm,
    backgroundColor: colors.border,
  },
});
