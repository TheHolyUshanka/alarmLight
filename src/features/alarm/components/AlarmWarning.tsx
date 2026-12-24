import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, Text } from 'react-native';
import { checkWakeAlarm, openWakeSettings, type WakeStatus } from '@native/alarm';
import { syncNativePlan, watchPlan } from '../services/syncNativePlan';
import { settingsSpacing, colors, fonts } from '@theme';
import { wakeGuidance } from '../alarmPermissions';

export function AlarmWarning({ enabled, volume }: { enabled: boolean; volume: number }) {
  const [status, setStatus] = useState<WakeStatus>('ready');
  const [failed, setFailed] = useState(false);
  useEffect(() => watchPlan(setFailed), []);
  useEffect(() => {
    if (Platform.OS !== 'android' || !enabled) return;
    let active = true;
    const check = () =>
      void checkWakeAlarm(volume).then((result) => {
        if (active) setStatus(result);
      });
    check();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        check();
        if (failed) void syncNativePlan().catch(() => undefined);
      }
    });
    const focus = AppState.addEventListener('focus', check);
    return () => {
      active = false;
      listener.remove();
      focus.remove();
    };
  }, [enabled, volume, failed]);
  const issue = enabled && status !== 'ready' && status !== 'muted' ? status : failed ? 'error' : null;
  if (!issue) return null;
  const guidance = wakeGuidance[issue];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        if (guidance.settings) void openWakeSettings(issue)?.catch(() => setStatus('error'));
        else
          void syncNativePlan()
            .then(() => setStatus('ready'))
            .catch(() => setFailed(true));
      }}
      style={{ paddingHorizontal: settingsSpacing.screen, paddingTop: settingsSpacing.row }}
    >
      <Text style={{ color: colors.sunrise, fontFamily: fonts.bold }}>
        {issue === 'error' ? 'Alarm changes unconfirmed. Tap to retry.' : guidance.text}
      </Text>
    </Pressable>
  );
}
