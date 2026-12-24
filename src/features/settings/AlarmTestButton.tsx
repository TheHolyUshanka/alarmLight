import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, Text } from 'react-native';
import { fontSizes, colors, fonts } from '@theme';
import { wakeGuidance, requestAlarmNotificationPermission } from '@features/alarm/alarmPermissions';
import { syncNativePlan } from '@features/alarm/services/syncNativePlan';
import { cancelWakeTest, checkWakeAlarm, openWakeSettings } from '@native/alarm';

/** Check permissions first. Flush the plan before scheduling so the test uses
 * the newly selected sound even if the user pressed Test immediately. */
export function AlarmTestButton({ volume }: { volume: number }) {
  const [busy, setBusy] = useState(false);
  async function test() {
    setBusy(true);
    try {
      await requestAlarmNotificationPermission();
      const readiness = await checkWakeAlarm(volume);
      if (readiness === 'ready') await syncNativePlan();
      const status = readiness === 'ready' ? await checkWakeAlarm(volume, true) : readiness;
      const guidance = wakeGuidance[status];
      if (Platform.OS === 'web') {
        window.alert(guidance.text);
      } else if (status === 'scheduled') {
        Alert.alert('Alarm in 10 seconds', guidance.text, [
          { text: 'Cancel test', onPress: cancelWakeTest },
          { text: 'OK' },
        ]);
      } else if (guidance.settings) {
        Alert.alert('Test alarm', guidance.text, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: guidance.settings,
            onPress: async () => {
              try {
                await openWakeSettings(status);
              } catch {
                await Linking.openSettings().catch(() => Alert.alert('Open Android settings', guidance.text));
              }
            },
          },
        ]);
      } else {
        Alert.alert('Test alarm', guidance.text);
      }
    } catch {
      Alert.alert('Test alarm', wakeGuidance.error.text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Test alarm"
      disabled={busy}
      onPress={test}
      style={styles.test}
    >
      <Text style={{ color: colors.settingsBackground, fontFamily: fonts.extraBold, fontSize: fontSizes.button }}>
        Test
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  test: {
    backgroundColor: colors.lavender,
    borderRadius: 22,
    minHeight: 37,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
