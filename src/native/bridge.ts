import { NativeModules, Platform } from 'react-native';
import type { AlarmNative } from './types';

/** The only lookup of the Android module. Other platforms use their local fallbacks. */
export function alarmNative(): AlarmNative | null {
  if (Platform.OS !== 'android') return null;
  const native = NativeModules.AlarmModule as AlarmNative | undefined;
  if (!native) return null;
  return native;
}
