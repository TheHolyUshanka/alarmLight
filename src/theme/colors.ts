export const colors = {
  temperatureGradient: ['#FF8A3D', '#FFD7A8', '#F7F4FF', '#8EB4FF'],
  noiseIcon: '#c4bcff',
  ocean: '#82ceff',
  wind: '#84dfd0',
  sheetBackdrop: '#050616bf',
  sheet: '#1e203c',
  sheetBorder: '#444767',
  sheetHandle: '#666986',
  sheetText: '#f5f5ff',
  sheetOption: '#292c4a',
  selectedOption: '#383462',
  optionText: '#dddfff',
  morningTint: '#ffbd6d',
  eveningTint: '#ffb48e',
  morningGradient: '#ef9948',
  eveningGradient: '#df846e',
  morningLabel: '#ffdcab',
  eveningLabel: '#ffd4b8',
  morningTab: '#513d2d',
  eveningTab: '#513643',
  chartGrid: '#ffffff40',
  sliderTrack: '#393d61',
  sliderThumb: '#faf9ff',
  napOption: '#303255',
  musicIcon: '#c6bfff',
  chevron: '#9b9fbb',
  musicTile: '#37335c',
  changeLabel: '#d8d5ff',
  settingsDivider: '#303352',
  actionGlow: 'rgba(143, 134, 255, 0.41)',

  lavender: '#b4a8ff',
  settingsCard: '#1b1d37',
  settingsBackground: '#101124',
  settingsSecondary: '#b1b5d1',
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
