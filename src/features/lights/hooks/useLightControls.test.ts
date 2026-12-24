import { act, renderHook } from '@testing-library/react-native';
import { readTargets } from '../services/targets';
import { useLightControls } from './useLightControls';
import type { SavedTarget, TargetStatus } from '../types';

jest.mock('../services/targets', () => ({ readTargets: jest.fn() }));

test('a late poll cannot overwrite an edit and overlapping reads are skipped', async () => {
  const targets: SavedTarget[] = [
    { id: 'desk', kind: 'elgato', name: 'Desk', ip: 'local', port: 9123, serialNumber: null, model: null },
  ];
  const { result } = await renderHook(() => useLightControls(targets, [], false));
  let finish!: (statuses: Record<string, TargetStatus>) => void;
  jest.mocked(readTargets).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const current: TargetStatus = {
    phase: 'ready',
    snapshot: { on: true, brightness: 50, kelvin: null, temperatureMixed: false, reachable: true },
  };
  await act(async () => {
    const pending = result.current.refresh();
    await result.current.refresh();
    result.current.onHold('desk', true);
    result.current.onStatus('desk', current);
    result.current.onHold('desk', false);
    finish({ desk: { phase: 'error', message: 'old response' } });
    await pending;
  });
  expect(readTargets).toHaveBeenCalledTimes(1);
  expect(result.current.statuses.desk).toEqual(current);
});
