export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Android's default action bar height (`?attr/actionBarSize`). */
export const topBarHeight = 56;

export const radii = {
  sm: 12,
  md: 16,
  lg: 24,
  pill: 999,
} as const;

/** Intermediate insets and row gaps shared by the alarm settings panels. */
export const settingsSpacing = {
  handle: 3,
  icon: 5,
  compact: 6,
  small: 9,
  row: 10,
  label: 11,
  card: 18,
  screen: 20,
  panel: 22,
  chart: 23,
  large: 28,
  bottom: 30,
} as const;
