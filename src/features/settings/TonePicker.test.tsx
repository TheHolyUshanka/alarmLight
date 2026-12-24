import { render, screen, fireEvent } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { listDeviceTones } from '@native/audio';
import { previewAlarm } from '@native/alarmPreview';
import { violetCity } from '@features/alarm/rampSettings';
import { TonePicker } from './TonePicker';

jest.mock('@native/audio', () => ({ listDeviceTones: jest.fn() }));
jest.mock('@native/alarmPreview', () => ({ previewAlarm: jest.fn() }));
const homecoming = { id: 'content://media/internal/audio/media/108', title: 'Homecoming' };
const system = { id: 'default', title: 'System default' };

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('holding a speaker previews the tone, only pressing its label selects it', async () => {
  jest.mocked(listDeviceTones).mockResolvedValue([system, homecoming]);
  const select = jest.fn();
  const listener = jest.spyOn(AppState, 'addEventListener');
  await render(<TonePicker tone={violetCity} volume={35} onSelect={select} onClose={jest.fn()} />);
  const speaker = await screen.findByLabelText('Hold to preview Homecoming');
  expect(screen.getByText('System default')).toBeTruthy();
  await fireEvent(speaker, 'longPress');
  expect(previewAlarm).toHaveBeenLastCalledWith(35, homecoming.id);
  await fireEvent(speaker, 'pressOut');
  expect(previewAlarm).toHaveBeenLastCalledWith(null);
  await fireEvent(speaker, 'longPress');
  const blur = listener.mock.calls.find(([event]) => event === 'blur');
  expect(blur).toBeDefined();
  (blur![1] as () => void)();
  expect(previewAlarm).toHaveBeenLastCalledWith(null);
  expect(select).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Homecoming'));
  expect(select).toHaveBeenCalledWith(homecoming);
});

test('a failed device query leaves the default and bundled sound selectable', async () => {
  jest.mocked(listDeviceTones).mockRejectedValue(new Error('unavailable'));
  await render(<TonePicker tone={violetCity} volume={0} onSelect={jest.fn()} onClose={jest.fn()} />);
  expect(await screen.findByText('Could not load built-in sounds.')).toBeTruthy();
  expect(screen.getByText('Violet City')).toBeTruthy();
  expect(screen.getByLabelText('Hold to preview System default')).toBeDisabled();
});
