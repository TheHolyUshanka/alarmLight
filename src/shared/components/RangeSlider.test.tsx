import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { createGestureController } from 'react-native-gesture-handler/jest-utils';
import { RangeSlider } from './RangeSlider';

test('a failed or cancelled drag never commits, while a horizontal drag commits once', async () => {
  const save = jest.fn(),
    preview = jest.fn();
  await render(
    <GestureHandlerRootView>
      <RangeSlider testID="volume" label="Volume" value={50} minimum={0} onCommit={save} onPreview={preview} />
    </GestureHandlerRootView>,
  );
  await fireEvent(screen.getByLabelText('Volume'), 'layout', { nativeEvent: { layout: { width: 200 } } });

  // Send the recognizer lifecycle explicitly. A vertical scroll fails before activation.
  const pan = createGestureController('volume');
  await act(async () => {
    pan.begin();
    pan.fail({ translationY: 15 });
  });
  expect(save).not.toHaveBeenCalled();
  expect(preview).not.toHaveBeenCalled();
  await act(async () => {
    pan.begin();
    pan.activate({ x: 120 });
    pan.cancel();
  });
  expect(save).not.toHaveBeenCalled();
  expect(preview).toHaveBeenLastCalledWith(null);
  await act(async () => {
    pan.begin();
    pan.activate({ x: 70 });
    pan.update({ x: 140 });
    pan.end({ x: 140 });
  });
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith(70);
});

test('screen reader controls respect bounds and disabled state', async () => {
  const save = jest.fn();
  const slider = (disabled: boolean) => (
    <GestureHandlerRootView>
      <RangeSlider label="Volume" value={98} onCommit={save} disabled={disabled} />
    </GestureHandlerRootView>
  );
  const { rerender } = await render(slider(false));
  const increment = () =>
    fireEvent(screen.getByLabelText('Volume'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
  await increment();
  expect(save).toHaveBeenLastCalledWith(100);
  await rerender(slider(true));
  await increment();
  expect(save).toHaveBeenCalledTimes(1);
});
