/**
 * Project Varna — Design System Tokens & Theme
 *
 * Single Source of Truth for JavaScript-level tokens.
 * Values are strictly aligned 1:1 with tailwind.config.js.
 */

export const COLORS = {
  // Brand Primary & Accents
  primary: '#087C94',
  primaryLight: '#DDF6FB',
  primaryBorder: '#C3EFF7',
  cyan: '#49CBEB',
  cyanSoft: 'rgba(73, 203, 235, 0.15)',
  cyanMuted: 'rgba(73, 203, 235, 0.35)',
  glowTag: 'rgba(73, 203, 235, 0.4)',
  accent: '#49CBEB',

  // Neutrals & Backgrounds
  background: '#FFFFFF',
  surface: '#F7F9FA',
  surfaceAlt: '#EEF2F3',
  surfaceTint: '#F0F9FB',
  surfaceTintAlt: '#F0FAFC',
  surfaceSubtle: '#F0F4F5',
  surfaceCardTint: '#F6F9FA',
  darkBackground: '#10161A',
  cardDark: '#12343A',
  ctaBg: '#1D1D1D',
  tabBar: '#1B1B1B',
  black: '#000000',
  white: '#FFFFFF',
  tagGlass: 'rgba(255, 255, 255, 0.6)',
  tagGlassStrong: 'rgba(255, 255, 255, 0.8)',
  backdrop: 'rgba(0, 0, 0, 0.45)',
  backdropDark: 'rgba(0, 0, 0, 0.5)',

  // Typography
  textPrimary: '#191C1D',
  textSecondary: '#526166',
  textSecondaryAlt: '#3D494D',
  textMuted: '#728085',
  textSubtle: '#8A969A',
  textWhite: '#FFFFFF',
  textLink: '#00687B',
  textDisclaimer: 'rgba(61, 73, 77, 0.7)',
  textCta: '#FFFFFF',

  // Borders & Dividers
  border: '#E4EAEC',
  borderLight: '#EEF2F4',
  borderSubtle: '#D8E2DF',
  borderAlt: '#E2EAED',
  borderTag: '#BCC9CD',

  // Status & Clinical Severity
  riskHigh: '#EF4444',
  riskHighAccent: '#DC2626',
  riskHighBg: '#FEE2E2',
  riskHighHero: 'rgba(220, 38, 38, 0.10)',
  riskHighBorder: 'rgba(220, 38, 38, 0.25)',

  riskUncertain: '#F59E0B',
  riskUncertainAccent: '#D97706',
  riskUncertainBg: '#FEF3C7',
  riskUncertainHero: 'rgba(217, 119, 6, 0.10)',
  riskUncertainBorder: 'rgba(217, 119, 6, 0.25)',

  riskLow: '#10B981',
  riskLowAccent: '#16A34A',
  riskLowBg: '#D1FAE5',
  riskLowHero: 'rgba(22, 163, 74, 0.10)',
  riskLowBorder: 'rgba(22, 163, 74, 0.25)',

  // Highlights & Warnings
  warning: '#F59E0B',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  warningText: '#92400E',
  danger: '#C62828',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FBD5D5',
  success: '#168447',
  successBg: '#E8F7EE',

  // Navigation
  tabActive: '#49CBEB',
  tabInactive: 'rgba(255, 255, 255, 0.6)',
} as const

export const FONTS = {
  regular: 'PlusJakartaSans_400Regular',
  semiBold: 'PlusJakartaSans_600SemiBold',
  boldItalic: 'CormorantGaramond_700Bold_Italic',
  medium: 'CormorantGaramond_500Medium',
} as const
