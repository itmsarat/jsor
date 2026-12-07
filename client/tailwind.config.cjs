const path = require('path');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [path.join(__dirname, 'index.html'), path.join(__dirname, 'src/**/*.{js,jsx}')],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F0F9F4',
          100: '#DCF1E4',
          500: '#1A613F',
          600: '#155234',
          700: '#0F3A25',
          mint: '#48E091',
        },
      },
      fontFamily: {
        sans: ['Cairo', 'Tajawal', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.04), 0 4px 16px -4px rgba(26,97,63,.08)',
      },
    },
  },
  plugins: [],
};
