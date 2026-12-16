/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Farmer dashboard (agricultural green; 600 is the required #2E7D32)
        farm: {
          50: '#E8F5E9', 100: '#C8E6C9', 200: '#A5D6A7', 300: '#81C784', 400: '#66BB6A',
          500: '#43A047', 600: '#2E7D32', 700: '#276B2B', 800: '#1B5E20', 900: '#124116',
        },
        // Customer marketplace (orange primary, blue secondary)
        shop: {
          50: '#FFF3E0', 100: '#FFE0B2', 200: '#FFCC80', 300: '#FFB74D', 400: '#FFA726',
          500: '#FB8C00', 600: '#F57C00', 700: '#E65100',
        },
        sky2: { 50: '#E3F2FD', 100: '#BBDEFB', 500: '#2874F0', 600: '#1F63D6', 700: '#1750B0' },
        // Hub partner dashboard
        hub: { 50: '#F1F5F9', 100: '#E2E8F0', 500: '#475569', 600: '#334155', 700: '#1E293B' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
