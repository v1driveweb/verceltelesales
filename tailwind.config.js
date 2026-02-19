/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Outfit', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        bg: {
          primary:   '#0A0E1A',
          secondary: '#0F1525',
          card:      '#131929',
          elevated:  '#1A2235',
          border:    '#1E2D45',
        },
        accent: {
          blue:       '#3B82F6',
          'blue-dim': '#1D4ED8',
          cyan:       '#06B6D4',
          green:      '#10B981',
          amber:      '#F59E0B',
          red:        '#EF4444',
          purple:     '#8B5CF6',
        },
        text: {
          primary:   '#F1F5F9',
          secondary: '#94A3B8',
          muted:     '#475569',
          inverse:   '#0A0E1A',
        },
      },
      boxShadow: {
        'card':      '0 0 0 1px rgba(30,45,69,0.8), 0 4px 24px rgba(0,0,0,0.4)',
        'glow-blue': '0 0 20px rgba(59,130,246,0.3)',
        'glow-cyan': '0 0 20px rgba(6,182,212,0.3)',
        'glow-green':'0 0 20px rgba(16,185,129,0.3)',
      },
      animation: {
        'pulse-slow':   'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-in':     'slideIn 0.2s ease-out',
        'fade-in':      'fadeIn 0.3s ease-out',
        'count-up':     'countUp 0.6s ease-out',
      },
      keyframes: {
        slideIn: {
          '0%':   { transform: 'translateX(-10px)', opacity: '0' },
          '100%': { transform: 'translateX(0)',     opacity: '1' },
        },
        fadeIn: {
          '0%':   { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
