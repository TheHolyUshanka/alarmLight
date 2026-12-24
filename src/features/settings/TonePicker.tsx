import { listDeviceTones } from '@native/audio';
import { useEffect, useState } from 'react';
import { AppState, FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fontSizes, settingsSpacing, spacing, colors, fonts } from '@theme';
import { previewAlarm } from '@native/alarmPreview';
import { violetCity, type AlarmTone } from '@features/alarm/rampSettings';

/**
 * Pressing a label saves a tone. Speaker holds are transient and must release playback on blur,
 * cancellation and unmount.
 */
export function TonePicker({
  tone,
  volume,
  onSelect,
  onClose,
}: {
  tone: AlarmTone;
  volume: number;
  onSelect: (tone: AlarmTone) => void;
  onClose: () => void;
}) {
  const [tones, setTones] = useState<AlarmTone[]>([violetCity]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const stop = () => previewAlarm(null);
    const listener = AppState.addEventListener('change', stop);
    const blur = Platform.OS === 'android' ? AppState.addEventListener('blur', stop) : null;
    if (Platform.OS === 'android') {
      listDeviceTones()
        .then((items: AlarmTone[]) => {
          if (active) setTones([violetCity, ...items]);
        })
        .catch(() => {
          if (active) {
            setFailed(true);
            setTones([violetCity, { id: 'default', title: 'System default' }]);
          }
        });
    }
    return () => {
      active = false;
      stop();
      listener.remove();
      blur?.remove();
    };
  }, []);
  return (
    <View style={s.overlay} accessibilityViewIsModal>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        style={StyleSheet.absoluteFill}
      />
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.title}>Alarm Sound</Text>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={onClose}>
            <Text style={s.link}>Cancel</Text>
          </Pressable>
        </View>
        <Text style={s.hint}>
          {failed
            ? 'Could not load built-in sounds.'
            : volume
              ? 'Hold the speaker to listen. Tap a name to select.'
              : 'Raise alarm volume to preview sounds.'}
        </Text>
        <FlatList
          data={tones}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => {
            const selected = item.id === tone.id;
            return (
              <View style={s.row}>
                <Pressable
                  style={s.choice}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => onSelect(item)}
                >
                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                    color={selected ? colors.lavender : colors.textMuted}
                    size={22}
                  />
                  <Text style={[s.name, selected && s.link]}>{item.title}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Hold to preview ' + item.title}
                  disabled={!volume}
                  onLongPress={() => previewAlarm(volume, item.id)}
                  delayLongPress={250}
                  onPressOut={() => previewAlarm(null)}
                  style={s.listen}
                >
                  <Ionicons
                    name="volume-medium-outline"
                    color={volume ? colors.lavender : colors.textMuted}
                    size={22}
                  />
                </Pressable>
              </View>
            );
          }}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: settingsSpacing.screen,
  },
  card: {
    backgroundColor: colors.settingsCard,
    maxHeight: '80%',
    borderRadius: 21,
    padding: settingsSpacing.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  title: { color: colors.textPrimary, fontFamily: fonts.extraBold, fontSize: fontSizes.heading },
  link: { color: colors.lavender, fontFamily: fonts.bold },
  hint: {
    color: colors.textSecondary,
    fontFamily: fonts.medium,
    fontSize: fontSizes.detail,
    marginBottom: settingsSpacing.row,
  },
  choice: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  name: { color: colors.textPrimary, flex: 1, fontFamily: fonts.medium, fontSize: fontSizes.body },
  listen: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
