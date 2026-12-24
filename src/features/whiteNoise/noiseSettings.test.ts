import { noiseDeadline, readSettings } from './noiseSettings';

test.each([
  [2, 28],
  [9, 24],
])('all night ends on the next local morning across a clock change, month %i', (month, day) => {
  const start = new Date(2026, month, day, 23).getTime();
  expect(noiseDeadline(start, 420, 0)).toEqual(new Date(2026, month, day + 1, 7).getTime());
  expect(noiseDeadline(start, 420, 30)).toBe(start + 1800000);
});
test('unknown tracks and corrupt JSON fall back to valid preferences', () => {
  const defaults = readSettings(null);
  expect(readSettings('{')).toEqual(defaults);
  expect(readSettings(JSON.stringify({ ...defaults, sound: 'unknown' }))).toEqual(defaults);
});
