/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [
    require('tailwind-animates')({
      duration: '1s',
      delay: '500ms',
      iterationCount: '1',
    }),
  ],
};
