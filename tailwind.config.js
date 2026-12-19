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
        brand: 'var(--brand)',
        'brand-fill': 'var(--brand-fill)',
        error: 'var(--error)',
        success: 'var(--success)',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          'Roboto',
          '"Segoe UI"',
          'system-ui',
          'sans-serif',
        ],
      },
      fontSize: {
        'large-title': ['34px', { lineHeight: '1.1', letterSpacing: '-0.03em', fontWeight: '800' }],
        'title': ['28px', { lineHeight: '1.14', letterSpacing: '-0.025em', fontWeight: '700' }],
        'headline': ['20px', { lineHeight: '1.22', letterSpacing: '-0.015em', fontWeight: '700' }],
        'body': ['17px', { lineHeight: '1.35', letterSpacing: '-0.01em', fontWeight: '500' }],
        'meta': ['15px', { lineHeight: '1.35', letterSpacing: '-0.005em', fontWeight: '500' }],
        'caption': ['13px', { lineHeight: '1.25', letterSpacing: '0em', fontWeight: '500' }],
      },
      boxShadow: {
        'subtle': '0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 14px rgba(0, 0, 0, 0.03)',
        'elevated': '0 4px 20px rgba(0, 0, 0, 0.06)',
        'card': 'var(--shadow-card)',
        'sheet': '0 -8px 36px rgba(0, 0, 0, 0.16)',
      },
    },
  },
  plugins: [],
};
