import { Platform } from 'react-native';
import { alarmNative } from './bridge';

export async function hueCredential(value: string, seal: boolean) {
  if (Platform.OS !== 'android') return value;
  const native = alarmNative();
  if (!native?.hueCredential) throw new Error('Update the Android build to access Hue credentials.');
  return native.hueCredential(value, seal);
}
