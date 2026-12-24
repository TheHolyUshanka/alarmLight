import { readHueInventory, setHueGroup } from './hue';
import { writeGroup } from './targets';
import type { SavedHueRoom } from '../types';

jest.mock('./hue', () => ({
  ...jest.requireActual('./hue'),
  readHueInventory: jest.fn(),
  setHueGroup: jest.fn(),
}));

test('shared Hue writes refresh one bridge once and report partial failures', async () => {
  const rooms: SavedHueRoom[] = ['1', '2', '3'].map((id) => ({
    id,
    kind: 'hue-room',
    name: id,
    bridgeId: 'b',
    groupId: id,
    groupKind: 'room',
  }));
  jest.mocked(setHueGroup).mockImplementation(async (_, id) => {
    if (id === '3') throw Error('offline');
  });
  jest.mocked(readHueInventory).mockResolvedValue({
    groups: rooms.slice(0, 2).map(({ id }) => ({ id, name: id, kind: 'room', lightIds: [] })),
    lights: [],
  });
  const results = await writeGroup(rooms, [{ id: 'b', name: 'Bridge', port: 80, ip: 'local', username: 'test' }], {
    on: true,
  });
  expect(readHueInventory).toHaveBeenCalledTimes(1);
  expect(results['1'].phase).toBe('ready');
  expect(results['3'].phase).toBe('error');
});
