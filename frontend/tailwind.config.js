/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          900: '#1B1C19',
          700: '#3A3B36',
          500: '#63645D',
          300: '#9C9D95',
        },
        paper: {
          DEFAULT: '#F6F5F1',
          card: '#FFFFFF',
          border: '#E3E1D9',
        },
        ledger: {
          900: '#0B3B34',
          700: '#0F5C4F',
          500: '#137A67',
          100: '#DEEFE9',
        },
        clay: {
          600: '#B8672F',
          100: '#F4E3D3',
        },
        status: {
          paid: '#137A67',
          paidBg: '#DEEFE9',
          pending: '#B8672F',
          pendingBg: '#F4E3D3',
          overdue: '#AC3B31',
          overdueBg: '#F6DEDB',
          available: '#3B6EA8',
          availableBg: '#DEE9F5',
          maintenance: '#8A6D3B',
          maintenanceBg: '#F1E6D0',
        },
      },
      fontFamily: {
        display: ['"Manrope"', 'sans-serif'],
        sans: ['"Inter"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(27, 28, 25, 0.04), 0 1px 6px rgba(27, 28, 25, 0.04)',
      },
      borderRadius: {
        card: '10px',
      },
    },
  },
  plugins: [],
}

