import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          green: 'var(--primary-green)',
          DEFAULT: '#1F5B34',
          hover: '#184729',
        },
        leaf: {
          green: 'var(--leaf-green)',
          DEFAULT: '#3F7D4E',
        },
        banana: {
          gold: 'var(--banana-gold)',
          DEFAULT: '#E8B923',
          hover: '#D4A81E',
        },
        maroon: {
          DEFAULT: '#7A2131',
          hover: '#651A27',
        },
        cream: {
          bg: '#FAF7F0',
        },
        charcoal: {
          text: '#1C2A1E',
        },
        pine: {
          50: '#F2F7F3',
          100: '#E2EFE5',
          200: '#C2DDC7',
          300: '#94C29E',
          400: '#62A371',
          500: '#3F7D4E',
          600: '#1F5B34',
          700: '#184A2A',
          800: '#133A21',
          900: '#0F2C1A',
          950: '#08170D',
        },
        dark: {
          bg: '#0D1710',
          surface: '#152319',
          border: '#243A2A',
          muted: '#8B9E90',
          text: '#E8EFE9',
        },
      },
      borderRadius: {
        card: '8px',
      },
      boxShadow: {
        card: '0 2px 8px rgba(31, 91, 52, 0.08)',
        modal: '0 10px 25px -5px rgba(28, 42, 30, 0.25)',
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
}

export default config
