/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dce7ff',
          200: '#c0d5ff',
          500: '#3563eb',
          600: '#254edb',
          700: '#1d3cb8',
          800: '#1b3393',
          900: '#1b2f76',
        },
      },
    },
  },
  plugins: [],
};
