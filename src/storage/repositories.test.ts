import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_LIGHT_RAMP } from '@features/alarm/rampSettings';
import type { SavedElgato } from '@features/lights/types';
import { getLightRamp, patchLightRamp } from './alarmRepository';
import { getTargets, upsertTarget, removeTarget, updateAddresses } from './lightRepository';
import { getPlanBridges, getHueBridges } from './bridgeRepository';
import { serialized } from './storage';

jest.mock('@native/credentials', () => ({
  hueCredential: async (value: string, seal: boolean) =>
    seal ? 'keystore:v1:' + value : value.slice('keystore:v1:'.length),
}));

beforeEach(async () => {
  await AsyncStorage.clear();
});
const lights: SavedElgato[] = ['A', 'B'].map((id) => ({
  id,
  kind: 'elgato',
  name: id,
  ip: 'old',
  port: 9123,
  serialNumber: null,
  model: null,
}));

test('concurrent writes survive and late discovery cannot resurrect a removed target', async () => {
  await Promise.all(lights.map(upsertTarget));
  await Promise.all(lights.map((target) => upsertTarget({ ...target, ip: target.id })));
  expect((await getTargets()).map((item) => (item.kind === 'elgato' ? item.ip : null))).toEqual(['A', 'B']);
  await patchLightRamp({ ...DEFAULT_LIGHT_RAMP, targetIds: ['A', 'B'], lightsEnabled: false });
  await Promise.all([removeTarget('A'), updateAddresses(lights, [])]);
  expect((await getTargets()).map((item) => item.id)).toEqual(['B']);
  await Promise.all([patchLightRamp({ alarmVolume: 42 }), patchLightRamp({ dimDuration: 90 })]);
  expect(await getLightRamp()).toMatchObject({ alarmVolume: 42, dimDuration: 90 });
  expect(await getLightRamp()).toMatchObject({ targetIds: ['B'], lightsEnabled: false });
});

test('a failed transaction does not poison later writes', async () => {
  await expect(
    serialized(async () => {
      throw new Error('failed');
    }),
  ).rejects.toThrow('failed');
  await upsertTarget(lights[0]);
  expect(await getTargets()).toEqual([lights[0]]);
});

test('tone preferences migrate, survive a save and reject foreign URIs', async () => {
  await AsyncStorage.setItem('lightRamp', '{}');
  expect((await getLightRamp()).alarmTone.id).toBe('violet');
  for (const id of ['default', 'content://media/internal/audio/media/108', 'file:///song']) {
    await patchLightRamp({ ...DEFAULT_LIGHT_RAMP, alarmTone: { id, title: 'Example' } });
    expect((await getLightRamp()).alarmTone.id).toBe(id.startsWith('file') ? 'violet' : id);
  }
});

test('Hue migration seals the stored plan and opens only the interactive copy', async () => {
  await AsyncStorage.setItem('hueBridges', JSON.stringify([{ id: 'b', ip: 'local', username: 'pairing' }]));
  expect((await getPlanBridges())[0].username).toBe('keystore:v1:pairing');
  expect((await getHueBridges())[0].username).toBe('pairing');
  expect((await getPlanBridges())[0].username).toBe('keystore:v1:pairing');
});
