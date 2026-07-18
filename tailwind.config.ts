import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        slate: {
          950: '#0b1020',
        },
        brand: {
          50: '#eef4ff',
          100: '#dbe6fe',
          200: '#bfd3fe',
          300: '#93b4fd',
          400: '#608dfa',
          500: '#3b66f5',
          600: '#2549ea',
          700: '#1d38d7',
          800: '#1e30ae',
          900: '#1e2e89',
        },
      },
    },
  },
  plugins: [],
};

export default config;
