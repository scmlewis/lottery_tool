/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#090909',
        'surface-container': '#121213',
        'surface-container-low': '#0e0e0f',
        'surface-container-lowest': '#060607',
        'surface-container-high': '#1a1a1c',
        'surface-container-highest': '#242427',
        'surface-variant': '#303034',
        'on-surface': '#f5f3ef',
        'on-surface-variant': '#8c8881',
        primary: '#f5f3ef',
        'primary-container': '#dcd8d0',
        'on-primary': '#090909',
        secondary: '#ff4d2e',
        'secondary-container': '#e03b1e',
        'on-secondary': '#ffffff',
        error: '#fb7185',
        outline: '#5e5b56',
        'outline-variant': '#262523',
      },
      fontFamily: {
        sans: ['"Geist Variable"', 'system-ui', 'sans-serif'],
        headline: ['"Geist Variable"', 'system-ui', 'sans-serif'],
        label: ['"Geist Mono Variable"', 'ui-monospace', 'monospace'],
        mono: ['"Geist Mono Variable"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
