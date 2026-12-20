export const colors = {
  background: '#0E1025',
  surface: '#171A35',
  border: '#2B2F57',
  divider: '#54577B',

  textPrimary: '#F4F5FB',
  textSecondary: '#A9ADCB',
  textMuted: '#7C80A6',

  accent: '#8F86FF',
  accentSoft: 'rgba(143, 134, 255, 0.22)',

  sunset: '#F28A6B',
  sunrise: '#F6B35C',

  /** Inset wells: slider tracks, switch off-state, and the dial ring. */
  track: '#22264B',

  backdrop: 'rgba(5, 6, 18, 0.7)',
} as const;

/** The light arc, from dimming through the night to the alarm. */
export const lightArcColors = {
  dimStart: colors.sunset,
  dimStartHighlight: '#FFE1C4',
  night: colors.accent,
  wake: colors.sunrise,
} as const;
