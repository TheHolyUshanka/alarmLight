import { napLimit } from './useNap';
import config from '@shared/alarmConfig.json';

test.each([
  [180, 600, 2, 59, true],
  [180, 600, 3, 0, false],
  [180, 600, 10, 0, true],
  [1380, 420, 1, 0, false],
  [1380, 420, 22, 59, true],
] as const)('nap availability from %i to %i at %i:%i', (bedtime, wakeUp, h, m, allowed) => {
  expect(napLimit({ bedtime, wakeUp }, new Date(2026, 1, 1, h, m))).toBe(allowed ? config.MAX_NAP_MINUTES : 0);
});
