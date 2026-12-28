/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}'
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Brand & Accents
        primary: '#087C94',
        'primary-light': '#DDF6FB',
        'primary-border': '#C3EFF7',
        cyan: '#49CBEB',
        'cyan-soft': 'rgba(73, 203, 235, 0.15)',
        'cyan-muted': 'rgba(73, 203, 235, 0.35)',
        'glow-tag': 'rgba(73, 203, 235, 0.4)',
        accent: '#49CBEB',

        // Backgrounds & Surfaces
        background: '#FFFFFF',
        'bg-primary': '#FFFFFF',
        surface: '#F7F9FA',
        'surface-alt': '#EEF2F3',
        'surface-tint': '#F0F9FB',
        'surface-tint-alt': '#F0FAFC',
        'surface-subtle': '#F0F4F5',
        'surface-card-tint': '#F6F9FA',
        'dark-background': '#10161A',
        'card-dark': '#12343A',
        'cta-bg': '#1D1D1D',
        'tab-bar': '#1B1B1B',
        'tag-glass': 'rgba(255, 255, 255, 0.6)',
        'tag-glass-strong': 'rgba(255, 255, 255, 0.8)',
        black: '#000000',
        white: '#FFFFFF',

        // Typography
        'text-primary': '#191C1D',
        'text-secondary': '#526166',
        'text-secondary-alt': '#3D494D',
        'text-muted': '#728085',
        'text-subtle': '#8A969A',
        'text-white': '#FFFFFF',
        'text-link': '#00687B',
        'text-disclaimer': 'rgba(61, 73, 77, 0.7)',
        'text-cta': '#FFFFFF',

        // Borders & Dividers
        border: '#E4EAEC',
        'border-light': '#EEF2F4',
        'border-subtle': '#D8E2DF',
        'border-alt': '#E2EAED',
        'border-tag': '#BCC9CD',

        // Status & Clinical Severity
        'risk-high': '#EF4444',
        'risk-high-accent': '#DC2626',
        'risk-high-bg': '#FEE2E2',
        'risk-high-hero': 'rgba(220, 38, 38, 0.10)',
        'risk-high-border': 'rgba(220, 38, 38, 0.25)',

        'risk-uncertain': '#F59E0B',
        'risk-uncertain-accent': '#D97706',
        'risk-uncertain-bg': '#FEF3C7',
        'risk-uncertain-hero': 'rgba(217, 119, 6, 0.10)',
        'risk-uncertain-border': 'rgba(217, 119, 6, 0.25)',

        'risk-low': '#10B981',
        'risk-low-accent': '#16A34A',
        'risk-low-bg': '#D1FAE5',
        'risk-low-hero': 'rgba(22, 163, 74, 0.10)',
        'risk-low-border': 'rgba(22, 163, 74, 0.25)',

        // Alerts & Clinical Highlights
        warning: '#F59E0B',
        'warning-bg': '#FFFBEB',
        'warning-border': '#FDE68A',
        'warning-text': '#92400E',
        danger: '#C62828',
        'danger-bg': '#FEF2F2',
        'danger-border': '#FBD5D5',
        success: '#168447',
        'success-bg': '#E8F7EE',

        // Navigation
        'tab-active': '#49CBEB',
        'tab-inactive': 'rgba(255, 255, 255, 0.6)'
      },
      fontFamily: {
        heading: ['CormorantGaramond_700Bold_Italic'],
        'heading-medium': ['CormorantGaramond_500Medium'],
        body: ['PlusJakartaSans_400Regular'],
        'body-semibold': ['PlusJakartaSans_600SemiBold']
      },
      fontSize: {
        hero: ['40px', { lineHeight: '50px' }],
        'cta-label': ['24px', { lineHeight: '32px' }],
        tag: ['20px', { lineHeight: '28px' }],
        tab: ['10px', { lineHeight: '14px', letterSpacing: '0.5px' }],
        body: ['16px', { lineHeight: '24px' }],
        link: ['14px', { lineHeight: '20px' }],
        disclaimer: ['12px', { lineHeight: '16px' }],
        micro: ['10px', { lineHeight: '14px' }],
        caption: ['11px', { lineHeight: '15px' }],
        sublabel: ['13px', { lineHeight: '18px' }],
        'title-sm': ['18px', { lineHeight: '24px' }],
        'title-md': ['22px', { lineHeight: '28px' }],
        'title-lg': ['28px', { lineHeight: '34px' }]
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        '2.5': '10px',
        md: '16px',
        '3.5': '14px',
        '4.5': '18px',
        '5': '20px',
        '5.5': '22px',
        lg: '24px',
        '7': '28px',
        xl: '32px',
        '2xl': '48px',
        'tab-gap': '26px'
      },
      borderRadius: {
        'card-sm': '10px',
        'card-md': '14px',
        card: '16px',
        'card-lg': '18px',
        'card-xl': '20px',
        'card-2xl': '24px',
        'card-3xl': '28px'
      },
      boxShadow: {
        soft: '0px 4px 12px rgba(0, 0, 0, 0.1)',
        deep: '0px 8px 24px rgba(0, 0, 0, 0.25)',
        card: '0px 1px 3px rgba(0, 0, 0, 0.08)',
        'glow-cyan': '0px 0px 12px rgba(73, 203, 235, 0.35)'
      }
    }
  },
  plugins: []
}
