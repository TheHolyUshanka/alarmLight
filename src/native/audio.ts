import { DeviceEventEmitter } from 'react-native';
import type { NoiseSound } from '@features/whiteNoise/noiseSettings';
import { alarmNative } from './bridge';

export async function listDeviceTones() {
  const native = alarmNative();
  if (!native?.alarmTones) throw new Error('Device tones unavailable');
  return native.alarmTones();
}

export async function noisePlaying() {
  return alarmNative()?.noisePlaying?.() ?? false;
}

export function watchNoise(listener: (playing: boolean) => void) {
  const subscription = DeviceEventEmitter.addListener('alarmLightNoise', listener);
  return () => subscription.remove();
}

export async function setNoise(sound: NoiseSound, volume: number, deadline: number) {
  const native = alarmNative();
  if (!native?.setNoise || !(await native.setNoise(sound, volume, deadline)))
    throw new Error('White noise unavailable');
}
