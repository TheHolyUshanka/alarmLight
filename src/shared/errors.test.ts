import { errorMessage, UserVisibleError } from './errors';
test('only approved messages may reach a device status', () => {
  expect(errorMessage(new Error('private request details'), 'Unavailable')).toBe('Unavailable');
  expect(errorMessage(new UserVisibleError('Pair again'), 'Unavailable')).toBe('Pair again');
});
