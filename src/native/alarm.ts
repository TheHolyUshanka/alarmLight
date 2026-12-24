import { Platform } from 'react-native';
import { alarmNative } from './bridge';
import type { NativeLightPlan, WakeStatus } from './types';
export type { WakeStatus } from './types';

export async function applyNativePlan(plan: NativeLightPlan): Promise<void> {
  const native = alarmNative();
  if (Platform.OS !== 'android') return;
  if (!native) throw new Error('Android alarm service unavailable');
  if (!(await native.applyPlan(JSON.stringify(plan)))) throw new Error('Alarm was not scheduled');
}

export async function checkWakeAlarm(volume: number, scheduleTest = false): Promise<WakeStatus> {
  const native = alarmNative();
  if (!native?.checkWakeAlarm) return 'unavailable';
  try {
    return await native.checkWakeAlarm(volume, scheduleTest);
  } catch {
    return 'error';
  }
}

export function openWakeSettings(issue: WakeStatus) {
  return alarmNative()?.openWakeSettings(issue);
}

export function cancelWakeTest() {
  alarmNative()?.cancelWakeTest();
}

export async function napDeadline() {
  return alarmNative()?.napDeadline?.() ?? 0;
}

export async function setNap(minutes: number) {
  const native = alarmNative();
  if (!native?.setNap) throw new Error('Install the updated Android build to use Nap.');
  return native.setNap(minutes);
}
