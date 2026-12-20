import { NativeModules, Platform } from 'react-native';

type AlarmNative = {
  applyPlan(planJson: string): Promise<boolean>;
  canScheduleExactAlarms(): Promise<boolean>;
  openExactAlarmSettings(): void;
  holdAutomationUntil(untilMillis: number): Promise<boolean>;
  previewWakeScreen(schedule: boolean): Promise<string>;
  openFullScreenIntentSettings(): void;
};

export type WakePreviewResult = 'ready' | 'scheduled' | 'needs_permission' | 'needs_exact_alarm';

function alarmNative(): AlarmNative | null {
  if (Platform.OS !== 'android') return null;
  const native = NativeModules.AlarmModule as AlarmNative | undefined;
  if (!native) return null;
  return native;
}

export async function applyNativePlan(plan: unknown): Promise<void> {
  const native = alarmNative();
  if (!native) return;
  await native.applyPlan(JSON.stringify(plan));
}

/** Android 12 can revoke exact alarms. Later versions grant them to this clock app. */
export async function canScheduleExactAlarms(): Promise<boolean> {
  const native = alarmNative();
  if (!native) return true;
  try {
    return await native.canScheduleExactAlarms();
  } catch {
    return true;
  }
}

export function openExactAlarmSettings(): void {
  alarmNative()?.openExactAlarmSettings();
}

/** Stops the fade that is running now, and leaves later alarms registered. */
export async function holdAutomationUntil(untilMillis: number): Promise<void> {
  const native = alarmNative();
  if (!native) return;
  await native.holdAutomationUntil(untilMillis);
}

/** Temporary. Checks permission, or shows the lock-screen alarm about 10 seconds later. */
export async function previewWakeScreen(schedule: boolean): Promise<WakePreviewResult> {
  const native = alarmNative();
  if (!native) return schedule ? 'scheduled' : 'ready';
  const result = await native.previewWakeScreen(schedule);
  if (result === 'needs_permission' || result === 'needs_exact_alarm' || result === 'ready') return result;
  return 'scheduled';
}

export function openFullScreenIntentSettings(): void {
  alarmNative()?.openFullScreenIntentSettings();
}
