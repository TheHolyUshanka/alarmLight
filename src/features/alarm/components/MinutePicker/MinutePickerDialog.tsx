import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { TextButton } from '@shared/components/TextButton';
import { fontSizes, colors, fonts, radii, spacing } from '@theme';
import { getHour, getMinute, padTwoDigits, type MinutesOfDay } from '@shared/utils/time';
import { MinuteClockFace } from './MinuteClockFace';

const AnimatedDigits = Animated.createAnimatedComponent(TextInput);

const MAX_DIALOG_WIDTH = 340;
const DIALOG_PADDING = spacing.xl;

const ENTER_SCALE = 0.92;
const ENTER_DURATION_MS = 180;

type MinutePickerDialogProps = {
  visible: boolean;
  title: string;
  time: MinutesOfDay;
  /** Keeps the clock hand inside the minutes that are still a valid bedtime and wake-up pair. */
  clampMinute: (minute: number) => number;
  onConfirm: (minute: number) => void;
  onDismiss: () => void;
};

/** Centered dialog modelled on Android's time picker, for fine-tuning minutes after snapping a dial handle to an hour. */
export function MinutePickerDialog({
  visible,
  title,
  time,
  clampMinute,
  onConfirm,
  onDismiss,
}: MinutePickerDialogProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [draftMinute, setDraftMinute] = useState(getMinute(time));
  const displayedMinute = useSharedValue(getMinute(time));
  const clampMinuteRef = useRef(clampMinute);
  clampMinuteRef.current = clampMinute;

  const enterProgress = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    const minute = getMinute(time);
    displayedMinute.value = minute;
    setDraftMinute(minute);
  }, [visible, time, displayedMinute]);

  useEffect(() => {
    enterProgress.value = visible ? withTiming(1, { duration: ENTER_DURATION_MS }) : 0;
  }, [visible, enterProgress]);

  const dialogAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ENTER_SCALE + (1 - ENTER_SCALE) * enterProgress.value }],
  }));

  const handleMinuteChange = useCallback((minute: number) => {
    setDraftMinute(clampMinuteRef.current(minute));
  }, []);

  const minuteDigitsProps = useAnimatedProps(() => {
    const text = padTwoDigits(displayedMinute.value);
    return { text, defaultValue: text };
  });

  const dialogWidth = Math.min(windowWidth - spacing.xl * 2, MAX_DIALOG_WIDTH);
  const faceSize = dialogWidth - DIALOG_PADDING * 2;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onDismiss}>
      {/* Modals render in a separate native root on Android, so gestures need their own root view. */}
      <GestureHandlerRootView style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onDismiss} accessibilityLabel="Dismiss" />

        <Animated.View style={[styles.dialog, { width: dialogWidth }, dialogAnimatedStyle]}>
          <Text style={styles.title}>{title.toUpperCase()}</Text>

          <View style={styles.timeRow}>
            <View style={styles.timeBox}>
              <Text style={styles.timeText}>{padTwoDigits(getHour(time))}</Text>
            </View>
            <Text style={styles.colon}>:</Text>
            <View style={[styles.timeBox, styles.timeBoxActive]}>
              <AnimatedDigits
                animatedProps={minuteDigitsProps}
                editable={false}
                caretHidden
                pointerEvents="none"
                underlineColorAndroid="transparent"
                style={[styles.timeText, styles.timeTextActive, styles.timeInput]}
              />
            </View>
          </View>

          <View style={styles.faceContainer}>
            <MinuteClockFace
              size={faceSize}
              minute={draftMinute}
              displayedMinute={displayedMinute}
              onChange={handleMinuteChange}
            />
          </View>

          <View style={styles.actions}>
            <TextButton title="Dismiss" onPress={onDismiss} />
            <TextButton title="OK" onPress={() => onConfirm(draftMinute)} />
          </View>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.backdrop,
  },
  dialog: {
    padding: DIALOG_PADDING,
    paddingBottom: spacing.md,
    borderRadius: radii.lg + 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.caption,
    letterSpacing: 1.6,
    color: colors.textSecondary,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  timeBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  timeBoxActive: {
    backgroundColor: colors.accentSoft,
  },
  timeText: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.clockLarge,
    fontVariant: ['tabular-nums'],
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  timeTextActive: {
    color: colors.textPrimary,
  },
  timeInput: {
    width: '100%',
    padding: 0,
    textAlign: 'center',
  },
  colon: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.clock,
    color: colors.textPrimary,
  },
  faceContainer: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});
