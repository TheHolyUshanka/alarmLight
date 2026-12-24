import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';

export const fontAssets = {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
};

// Android ignores `fontWeight` for custom fonts, so each weight is its own family.
export const fonts = {
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extraBold: 'Manrope_800ExtraBold',
} as const;

export const fontSizes = {
  caption: 12,
  detail: 13,
  label: 14,
  button: 15,
  body: 16,
  section: 17,
  heading: 20,
  title: 21,
  sheetTitle: 23,
  largeTitle: 26,
  display: 28,
  clock: 48,
  clockLarge: 52,
} as const;
