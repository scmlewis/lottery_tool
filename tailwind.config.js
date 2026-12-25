/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#0c0c0e',
        'surface-container-lowest': '#09090b',
        'surface-container-low': '#121215',
        'surface-container': '#16161a',
        'surface-container-high': '#1e1e24',
        'surface-container-highest': '#27272e',
        'surface-variant': '#32323b',
        'on-surface': '#f2f0ec',
        'on-surface-variant': '#9a978f',
        primary: '#e5b94e',
        'primary-container': '#c99d36',
        'on-primary': '#111113',
        secondary: '#d4724e',
        'secondary-container': '#b85c3b',
        'on-secondary': '#ffffff',
        error: '#e56b6f',
        success: '#6bbf8e',
        outline: '#6b6970',
        'outline-variant': '#2a2a32',
      },
      fontFamily: {
        sans: ['"Geist Variable"', 'system-ui', '-apple-system', 'sans-serif'],
        headline: ['"Geist Variable"', 'system-ui', '-apple-system', 'sans-serif'],
        label: ['"Geist Mono Variable"', 'ui-monospace', 'monospace'],
        mono: ['"Geist Mono Variable"', 'ui-monospace', 'monospace'],
      },
      transitionTimingFunction: {
        expo: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
