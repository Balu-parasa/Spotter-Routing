/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          50: '#F8FAFC',
          100: '#F1F5F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#94A3B8',
          500: '#64748B',
          600: '#475569',
          700: '#334155',
          800: '#1E293B',
          900: '#0F172A',
        },
        risk: {
          low: '#16A34A',       // Clean Green
          moderate: '#EAB308',  // Amber/Yellow
          high: '#F97316',      // Orange
          severe: '#DC2626',    // Red
          notravel: '#7F1D1D',  // Deep Maroon
        }
      }
    },
  },
  plugins: [],
}

