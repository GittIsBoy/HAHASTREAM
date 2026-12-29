/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Geist"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        shell: '#0e0f12',
        canvas: '#0a0b0d',
        card: '#13151a',
        raised: '#1b1e25',
        paper: '#f4f5f7',
        ink: {
          DEFAULT: '#f2f3f5',
          secondary: '#9ea3b0',
          muted: '#6f7584',
          dark: '#111215',
        },
        signal: {
          DEFAULT: '#4c9aff',
          soft: 'rgba(76, 154, 255, 0.14)',
        },
        gold: {
          DEFAULT: '#f5b544',
          soft: 'rgba(245, 181, 68, 0.14)',
        },
        win: {
          DEFAULT: '#34d399',
          soft: 'rgba(52, 211, 153, 0.14)',
        },
        loss: {
          DEFAULT: '#f4656e',
          soft: 'rgba(244, 101, 110, 0.14)',
        },
        stale: '#f5b544',
      },
      borderColor: {
        hairline: 'rgba(255, 255, 255, 0.07)',
        'hairline-strong': 'rgba(255, 255, 255, 0.14)',
      },
      borderRadius: {
        keycap: '6px',
        control: '12px',
        card: '20px',
        panel: '24px',
      },
      transitionTimingFunction: {
        studio: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
