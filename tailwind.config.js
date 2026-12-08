/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'] },
      colors: { navy: { 950: '#070b24', 900: '#0b1033', 800: '#12194a', 700: '#1b2563' } },
    },
  },
  plugins: [],
};
