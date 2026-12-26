/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#15803D',
          dark: '#0F5132',
          hover: '#166534',
          tint: '#E8F5EC',
          'tint-dark': '#132A1E',
        },
        surface: {
          bg: 'var(--bg)',
          card: 'var(--card)',
          elevated: 'var(--elevated)',
          muted: 'var(--muted)',
          border: 'var(--border)',
        },
        ink: {
          DEFAULT: 'var(--ink)',
          secondary: 'var(--ink-secondary)',
          tertiary: 'var(--ink-tertiary)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(20, 40, 29, 0.06), 0 1px 3px 0 rgba(20, 40, 29, 0.04)',
        card: '0 8px 30px -8px rgba(15, 81, 50, 0.10), 0 2px 8px -2px rgba(20, 40, 29, 0.04)',
        float: '0 16px 40px -12px rgba(15, 81, 50, 0.18)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'fade-in': 'fade-in 0.25s ease-out forwards',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
  plugins: [],
};
