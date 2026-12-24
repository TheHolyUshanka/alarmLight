import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { fontSizes, spacing, colors, fonts } from '@theme';

type SliderProps = {
  value: number;
  testID?: string;
  label?: string;
  minimum?: number;
  maximum?: number;
  step?: number;
  format?: (value: number, dragging: boolean) => string;
  trackColors?: readonly [string, string, ...string[]];
  accessibilityStep?: number;
  tint?: string;
  gradientStart?: string;
  inline?: boolean;
  disabled?: boolean;
  onCommit: (value: number) => void;
  onPreview?: (value: number | null) => void;
};

/**
 * Draft values are local to the drag. The consumer sees live previews, a null preview on stop, and
 * one commit only after a successful horizontal drag.
 */
export function RangeSlider({
  value,
  testID,
  label = 'Brightness',
  minimum = 1,
  maximum = 100,
  step = 1,
  format = (n) => n + '%',
  tint = colors.accent,
  gradientStart = tint,
  trackColors,
  accessibilityStep = 5,
  inline = false,
  disabled = false,
  onCommit,
  onPreview,
}: SliderProps) {
  const width = useRef(0);
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;
  const fraction = (shown - minimum) / (maximum - minimum);
  const current = useRef({ value, onCommit, onPreview });
  current.current = { value, onCommit, onPreview };

  // Keep the recognizer alive across renders while dragging. Failed pans belong
  // to the scroll view and must never commit a value or start a preview.
  const touch = useRef<{
    hold?: ReturnType<typeof setTimeout>;
    last: number | null;
    listening: boolean;
  }>({ last: null, listening: false });
  const interaction = useMemo(() => {
    const listen = (n: number) => {
      if (!current.current.onPreview) return;
      touch.current.listening = true;
      current.current.onPreview(n);
    };
    const stop = () => {
      clearTimeout(touch.current.hold);
      if (touch.current.listening) current.current.onPreview?.(null);
      touch.current.listening = false;
      touch.current.last = null;
    };
    const adjust = ({ x }: { x: number }) => {
      if (!width.current) return;
      const ratio = Math.min(1, Math.max(0, x / width.current));
      const next = minimum + Math.round((ratio * (maximum - minimum)) / step) * step;
      if (touch.current.last === next) return;
      touch.current.last = next;
      setDraft(next);
      listen(next);
    };
    const gesture = Gesture.Pan()
      .runOnJS(true)
      .enabled(!disabled)
      .activeOffsetX([-10, 10])
      .failOffsetY([-7, 7])
      .onBegin(() => {
        if (current.current.onPreview) touch.current.hold = setTimeout(() => listen(current.current.value), 300);
      })
      .onStart((event) => {
        clearTimeout(touch.current.hold);
        adjust(event);
      })
      .onUpdate(adjust)
      .onFinalize((_, success) => {
        const next = touch.current.last;
        stop();
        setDraft(null);
        if (success && next !== null && next !== current.current.value) current.current.onCommit(next);
      });
    if (testID) gesture.withTestId(testID);
    return { gesture, stop };
  }, [disabled, minimum, maximum, step, testID]);

  useEffect(() => interaction.stop, [interaction]);

  const caption = (
    <Text style={[styles.value, { color: inline ? colors.textPrimary : tint }]}>
      {format(shown, draft !== null)}
    </Text>
  );
  return (
    <View style={[inline && styles.row, disabled && { opacity: 0.4 }]}>
      {inline ? (
        <Feather name={shown ? 'volume-1' : 'volume-x'} size={19} color={colors.settingsSecondary} />
      ) : (
        <View style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          {caption}
        </View>
      )}
      <GestureDetector gesture={interaction.gesture} touchAction="pan-y">
        <View
          collapsable={false}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityState={{ disabled }}
          accessibilityValue={{ min: minimum, max: maximum, now: shown, text: format(shown, draft !== null) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (disabled) return;
            const delta = nativeEvent.actionName === 'increment' ? accessibilityStep : -accessibilityStep;
            onCommit(Math.max(minimum, Math.min(maximum, value + delta)));
          }}
          onLayout={(event) => {
            width.current = event.nativeEvent.layout.width;
          }}
          style={[styles.slider, inline && { flex: 1 }]}
        >
          <View style={styles.track}>
            {trackColors ? (
              <LinearGradient
                colors={trackColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.track}
              />
            ) : (
              <LinearGradient
                colors={[gradientStart, tint]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ width: `${fraction * 100}%`, height: 6, borderRadius: 3 }}
              />
            )}
          </View>
          <View
            style={[styles.knob, { left: `${fraction * 100}%`, transform: [{ translateX: -20 * fraction }] }]}
          />
        </View>
      </GestureDetector>
      {inline && caption}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.lg },
  label: { fontFamily: fonts.medium, fontSize: fontSizes.button, color: colors.textPrimary },
  value: { fontFamily: fonts.extraBold, fontSize: fontSizes.button, fontVariant: ['tabular-nums'] },
  slider: { height: 36, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.sliderTrack },
  knob: {
    position: 'absolute',
    top: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.sliderThumb,
    elevation: 3,
  },
});
