/**
 * Project Varna — Design System Tokens & Theme
 */

export const COLORS = {
  // Brand Primary & Accents
  primary: '#087C94',
  primaryLight: '#DDF6FB',
  primaryBorder: '#C3EFF7',
  cyan: '#49CBEB',
  cyanSoft: 'rgba(73, 203, 235, 0.15)',
  cyanMuted: 'rgba(73, 203, 235, 0.35)',

  // Neutrals & Backgrounds
  background: '#FFFFFF',
  surface: '#F7F9FA',
  surfaceAlt: '#EEF2F3',
  darkBackground: '#10161A',
  black: '#000000',

  // Typography
  textPrimary: '#191C1D',
  textSecondary: '#526166',
  textMuted: '#728085',
  textSubtle: '#8A969A',
  textWhite: '#FFFFFF',

  // Borders & Dividers
  border: '#E4EAEC',
  borderLight: '#EEF2F4',

  // Status & Clinical Severity
  riskHigh: '#EF4444',
  riskHighBg: '#FEE2E2',
  riskUncertain: '#F59E0B',
  riskUncertainBg: '#FEF3C7',
  riskLow: '#10B981',
  riskLowBg: '#D1FAE5',

  // Highlights & Warnings
  warning: '#F59E0B',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  warningText: '#92400E',
} as const

export const FONTS = {
  regular: 'PlusJakartaSans_400Regular',
  semiBold: 'PlusJakartaSans_600SemiBold',
  boldItalic: 'CormorantGaramond_700Bold_Italic',
  medium: 'CormorantGaramond_500Medium',
} as const

