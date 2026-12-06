/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        maroon: {
          50: '#fdf3f3',
          100: '#f8dfe0',
          200: '#f0c2c4',
          300: '#e49a9e',
          400: '#d56b72',
          500: '#c04550',
          600: '#a53340',
          700: '#801818',
          800: '#6b1414',
          900: '#4a0e0e',
          950: '#2d0505',
        },
        gold: {
          50: '#fdfae5',
          100: '#faf3c3',
          200: '#f5e68a',
          300: '#eed64e',
          400: '#e6c22a',
          500: '#d4a017',
          600: '#b37d0f',
          700: '#8a5c0e',
          800: '#74491a',
          900: '#633c18',
        },
        cream: {
          50: '#fdfbf5',
          100: '#faf6ea',
          200: '#f4ebd3',
        },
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
      },
      animation: {
        'fade-up': 'fade-up .35s ease-out both',
        'fade-in': 'fade-in .2s ease-out both',
      },
    },
  },
  plugins: [],
};
