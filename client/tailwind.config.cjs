const path = require('path');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [path.join(__dirname, 'index.html'), path.join(__dirname, 'src/**/*.{js,jsx}')],
  theme: {
    extend: {
      colors: {
        brand: {
          // ألوان شعار جمعية مسارات الشبابية
          50: '#EEF7FB',
          100: '#D6ECF4',
          500: '#1A8CB3',
          600: '#157396',
          700: '#0F5470',
          mint: '#F7B217',
        },
      },
      fontFamily: {
        sans: ['Cairo', 'Tajawal', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.04), 0 4px 16px -4px rgba(26,140,179,.08)',
      },
    },
  },
  plugins: [],
};
