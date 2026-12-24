import AsyncStorage from '@react-native-async-storage/async-storage';

import { Platform } from 'react-native';
import type { HueBridgeRecord } from '@features/lights/types';
import { hueCredential } from '@native/credentials';
import { serialized, BRIDGES_KEY } from './storage';
import { parseBridge, readList } from './validators';

/** Called inside a serialized operation. Migrate old pairings once, preserving sealed
 * credentials for scheduled alarms. Only interactive Hue requests need plaintext. */
export async function storedBridges(): Promise<HueBridgeRecord[]> {
  const raw = await AsyncStorage.getItem(BRIDGES_KEY);
  const bridges = readList(raw)
    .map(parseBridge)
    .filter((bridge): bridge is HueBridgeRecord => bridge !== null);
  if (Platform.OS === 'android' && bridges.some((item) => !item.username.startsWith('keystore:v1:'))) {
    const migrated = await Promise.all(
      bridges.map(async (item) => ({
        ...item,
        username: await hueCredential(item.username, true),
      })),
    );
    await AsyncStorage.setItem(BRIDGES_KEY, JSON.stringify(migrated));
    return migrated;
  }
  return bridges;
}

export function getPlanBridges() {
  return serialized(storedBridges);
}

export async function getHueBridges(): Promise<HueBridgeRecord[]> {
  const bridges = await getPlanBridges();
  const opened = await Promise.allSettled(
    bridges.map(async (item) => ({
      ...item,
      username: await hueCredential(item.username, false),
    })),
  );
  return opened.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
}

export function upsertHueBridge(bridge: HueBridgeRecord) {
  return serialized(async () => {
    const bridges = await storedBridges();
    const next = new Map(bridges.map((item) => [item.id.toLowerCase(), item]));
    next.set(bridge.id.toLowerCase(), { ...bridge, username: await hueCredential(bridge.username, true) });
    await AsyncStorage.setItem(BRIDGES_KEY, JSON.stringify([...next.values()]));
  });
}
