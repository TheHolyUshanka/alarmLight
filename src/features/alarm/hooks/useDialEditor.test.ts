import { act, renderHook, waitFor } from '@testing-library/react-native';
import { getSleepSchedule } from '@storage/alarmRepository';
import { setSleepSchedule } from '../services/planChanges';
import { useDialEditor } from './useDialEditor';

jest.mock('@storage/alarmRepository', () => ({ getSleepSchedule: jest.fn() }));
jest.mock('../services/planChanges', () => ({ setSleepSchedule: jest.fn() }));

test('a dismissed drag restores the original minutes without changing the saved schedule', async () => {
  const original = { bedtime: 1380, wakeUp: 435 };
  jest.mocked(getSleepSchedule).mockResolvedValue(original);
  jest.mocked(setSleepSchedule).mockResolvedValue();
  const { result } = await renderHook(() => useDialEditor());
  await waitFor(() => expect(result.current.scheduleLoaded).toBe(true));
  const drag = async () =>
    act(async () => {
      result.current.rememberHandleTime('wakeUp');
      result.current.setHour('wakeUp', 8);
      result.current.openMinutePicker('wakeUp');
    });
  await drag();
  expect(result.current.schedule.wakeUp).toBe(480);
  await act(async () => result.current.dismissMinutePicker());
  expect(result.current.schedule).toEqual(original);
  expect(setSleepSchedule).not.toHaveBeenCalled();
  await drag();
  await act(async () => result.current.confirmMinute(20));
  expect(setSleepSchedule).toHaveBeenCalledTimes(1);
  expect(setSleepSchedule).toHaveBeenCalledWith({ ...original, wakeUp: 500 });
});
