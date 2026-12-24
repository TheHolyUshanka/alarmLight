import type { AlarmTone } from '@features/alarm/rampSettings';
import type { NoiseSound } from '@features/whiteNoise/noiseSettings';

/** Contract implemented by AlarmModule.kt. Deadlines are epoch milliseconds,
 * alarm times are local minutes after midnight and volumes are percentages. */
export type AlarmNative = {
  alarmTones(): Promise<AlarmTone[]>;
  previewTone(percent: number, tone: string): void;
  noisePlaying(): Promise<boolean>;
  setNoise(sound: NoiseSound, volume: number, deadline: number): Promise<boolean>;
  hueCredential(value: string, seal: boolean): Promise<string>;
  napDeadline(): Promise<number>;
  setNap(minutes: number): Promise<number>;
  applyPlan(planJson: string): Promise<boolean>;
  checkWakeAlarm(volume: number, scheduleTest: boolean): Promise<WakeStatus>;
  openWakeSettings(issue: WakeStatus): Promise<boolean>;
  cancelWakeTest(): void;
};

export type WakeStatus =
  | 'ready'
  | 'scheduled'
  | 'exact'
  | 'notifications'
  | 'channel'
  | 'fullscreen'
  | 'muted'
  | 'system_muted'
  | 'unavailable'
  | 'error';

export type NativeTarget = {
  kind: 'elgato' | 'hue-room' | 'hue-selection';
  ip: string;
  port: number;
  username?: string;
  groupId?: string;
  lightIds?: string[];
};

/** Connection details the foreground service can use without starting JavaScript. */
export type NativeLightPlan = {
  enabled: boolean;
  lightsEnabled: boolean;
  alarmTone: string;
  alarmVolume: number;
  bedtime: number;
  wakeUp: number;
  dimDuration: number;
  brightenDuration: number;
  dimStartBrightness: number;
  dimEndBrightness: number;
  brightenStartBrightness: number;
  brightenEndBrightness: number;
  targets: NativeTarget[];
};
