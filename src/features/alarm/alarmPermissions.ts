import { PermissionsAndroid, Platform } from 'react-native';
import type { WakeStatus } from '@native/alarm';

export async function requestAlarmNotificationPermission(): Promise<void> {
  if (Platform.OS !== 'android' || Platform.Version < 33) return;
  await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
}

export const wakeGuidance: Record<WakeStatus, { text: string; settings?: string }> = {
  ready: { text: 'Start a 10-second test, then lock your phone. Swipe right to stop the alarm.' },
  scheduled: { text: 'Lock your phone now. Swipe right to stop the alarm.' },
  notifications: {
    text: 'Allow notifications so the alarm can appear on the lock screen.',
    settings: 'Allow notifications',
  },
  channel: {
    text: 'Enable the Alarm notification category and let it pop up on screen.',
    settings: 'Alarm notifications',
  },
  fullscreen: {
    text: 'Allow full-screen alerts to show the swipe control over the lock screen.',
    settings: 'Allow full-screen alerts',
  },
  exact: { text: 'Allow alarms and reminders so the alarm can ring on time.', settings: 'Allow exact alarms' },
  system_muted: {
    text: 'Your phone’s alarm volume is muted. Turn it up to hear the alarm.',
    settings: 'Sound settings',
  },
  muted: { text: 'Raise Alarm volume above 0% to hear the alarm.' },
  unavailable: {
    text: 'Install the updated Android build to test the alarm. This version lacks the native alarm service.',
  },
  error: { text: 'Android could not set the alarm. Please try again.' },
};
