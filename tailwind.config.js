/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        chitkara: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
          DEFAULT: '#D71920',
          dark: '#B51218',
        },
        ios: {
          bg: 'var(--bg-main)',
          surface: 'var(--surface-primary)',
          secondary: 'var(--surface-secondary)',
          tertiary: 'var(--surface-tertiary)',
          label: 'var(--text-primary)',
          'label-secondary': 'var(--text-secondary)',
          'label-tertiary': 'var(--text-tertiary)',
          separator: 'var(--separator)',
          accent: 'var(--accent)',
          'accent-soft': 'var(--accent-soft)',
          'alt-bg': 'var(--alt-bg)',
          'alt-border': 'var(--alt-border)',
          'alt-label': 'var(--alt-label)',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          'system-ui',
          'sans-serif',
        ],
      },
      borderRadius: {
        'ios-card': '22px',
        'ios-tile': '16px',
        'ios-control': '12px',
      },
      boxShadow: {
        'subtle': '0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 14px rgba(0, 0, 0, 0.03)',
        'elevated': '0 4px 20px rgba(0, 0, 0, 0.06)',
        'ios-card': 'var(--shadow-card)',
        'ios-tile': 'var(--shadow-tile)',
        'ios-sheet': '0 -8px 36px rgba(0, 0, 0, 0.14)',
      },
    },
  },
  plugins: [],
};
