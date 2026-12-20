import type { WithSpringConfig } from 'react-native-reanimated';

export const springs = {
  press: { damping: 15, stiffness: 320, mass: 0.6 },
  handle: { damping: 14, stiffness: 260 },
} satisfies Record<string, WithSpringConfig>;

export const durations = {
  toggle: 220,
} as const;
