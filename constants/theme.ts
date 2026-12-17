import { Platform, type TextStyle } from 'react-native';

export const webInputStyle: TextStyle | undefined =
  Platform.OS === 'web' ? ({ outlineWidth: 0 } as TextStyle) : undefined;

export const Colors = {
  primaryGreen: '#16A34A',
  primaryGreenDark: '#15803D',
  primaryGreenLight: '#DCFCE7',
  primaryGreenSoft: '#ECFDF5',

  primaryRed: '#DC2626',
  primaryRedDark: '#B91C1C',
  primaryRedLight: '#FEE2E2',
  primaryRedSoft: '#FEF2F2',

  primaryBlue: '#2563EB',
  primaryBlueDark: '#1D4ED8',
  primaryBlueLight: '#DBEAFE',

  background: '#F3F5F7',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textLight: '#94A3B8',
  white: '#FFFFFF',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;
