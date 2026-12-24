import { applyNativePlan } from '@native/alarm';
import { syncNativePlan, watchPlan } from './syncNativePlan';
import { patchLightRamp } from './planChanges';
import { DEFAULT_LIGHT_RAMP } from '../rampSettings';

jest.mock('@native/alarm', () => ({ applyNativePlan: jest.fn() }));

test('a failed sync notifies the screen and recovers on the next saved edit', async () => {
  const apply = jest.mocked(applyNativePlan);
  apply.mockRejectedValueOnce(new Error('failed'));
  const listener = jest.fn();
  const stop = watchPlan(listener);
  try {
    await expect(syncNativePlan()).rejects.toThrow('failed');
    expect(listener).toHaveBeenLastCalledWith(true);
    await patchLightRamp({ ...DEFAULT_LIGHT_RAMP, alarmVolume: 42 });
    await syncNativePlan();
    expect(listener).toHaveBeenLastCalledWith(false);
    expect(apply).toHaveBeenLastCalledWith(expect.objectContaining({ alarmVolume: 42 }));
  } finally {
    stop();
  }
});

test('concurrent requests share one pending plan read', async () => {
  const apply = jest.mocked(applyNativePlan);
  apply.mockClear();
  await Promise.all([syncNativePlan(), syncNativePlan(), syncNativePlan()]);
  expect(apply).toHaveBeenCalledTimes(1);
});
