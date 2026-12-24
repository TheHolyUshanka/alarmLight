import { alarmNative } from './bridge';

export function previewAlarm(percent: number | null, tone = 'violet') {
  alarmNative()?.previewTone?.(percent ?? -1, tone);
}
