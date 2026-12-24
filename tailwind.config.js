/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#0f0f10',
        'surface-container': '#19191b',
        'surface-container-low': '#141416',
        'surface-container-lowest': '#0b0b0c',
        'surface-container-high': '#222225',
        'surface-container-highest': '#2c2c30',
        'surface-variant': '#39383c',
        'on-surface': '#eceae6',
        'on-surface-variant': '#a39e93',
        primary: '#f0c850',
        'primary-container': '#cfa334',
        'on-primary': '#111112',
        secondary: '#e8522e',
        'secondary-container': '#d44522',
        'on-secondary': '#ffffff',
        error: '#fb7185',
        outline: '#6e6c73',
        'outline-variant': '#323236',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        headline: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        label: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
