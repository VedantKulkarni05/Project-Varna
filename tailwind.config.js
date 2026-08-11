/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}'
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#ffffff',
        'glow-tag': 'rgba(73, 203, 235, 0.4)',
        'text-primary': '#191c1d',
        'text-secondary': '#3d494d',
        'text-disclaimer': 'rgba(61, 73, 77, 0.7)',
        'text-link': '#00687b',
        'text-cta': '#ffffff',
        'cta-bg': '#1d1d1d',
        'tab-bar': '#1b1b1b',
        'tag-glass': 'rgba(255, 255, 255, 0.6)',
        'tag-glass-strong': 'rgba(255, 255, 255, 0.8)',
        'border-tag': '#bcc9cd',
        accent: '#49cbeb',
        'tab-active': '#49cbeb',
        'tab-inactive': 'rgba(255, 255, 255, 0.6)'
      },
      fontFamily: {
        heading: ['CormorantGaramond_700Bold_Italic'],
        body: ['PlusJakartaSans_400Regular'],
        'body-semibold': ['PlusJakartaSans_600SemiBold']
      },
      fontSize: {
        hero: ['40px', { lineHeight: '50px' }],
        'cta-label': ['24px', { lineHeight: '32px' }],
        tag: ['20px', { lineHeight: '28px' }],
        tab: ['10px', { lineHeight: '14px', letterSpacing: '0.8px' }],
        body: ['16px', { lineHeight: '24px' }],
        link: ['14px', { lineHeight: '20px' }],
        disclaimer: ['12px', { lineHeight: '16px' }]
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        '2.5': '10px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        '2xl': '48px',
        'tab-gap': '26px'
      },
      boxShadow: {
        soft: '0px 4px 12px rgba(0, 0, 0, 0.1)',
        deep: '0px 8px 24px rgba(0, 0, 0, 0.25)'
      }
    }
  },
  plugins: []
}
