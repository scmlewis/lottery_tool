/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--bg-rgb) / <alpha-value>)',
        'surface-container': 'rgb(var(--surface-rgb) / <alpha-value>)',
        'surface-container-low': 'rgb(var(--surface-low-rgb) / <alpha-value>)',
        'surface-container-lowest': 'rgb(var(--surface-lowest-rgb) / <alpha-value>)',
        'surface-container-high': 'rgb(var(--surface-high-rgb) / <alpha-value>)',
        'surface-container-highest': 'rgb(var(--surface-highest-rgb) / <alpha-value>)',
        'surface-variant': 'rgb(var(--surface-highest-rgb) / <alpha-value>)',
        'on-surface': 'rgb(var(--ink-rgb) / <alpha-value>)',
        'on-surface-variant': 'rgb(var(--muted-rgb) / <alpha-value>)',
        primary: 'rgb(var(--ink-rgb) / <alpha-value>)',
        'primary-container': 'rgb(var(--muted-rgb) / <alpha-value>)',
        'on-primary': 'rgb(var(--bg-rgb) / <alpha-value>)',
        secondary: 'rgb(var(--accent-rgb) / <alpha-value>)',
        'secondary-container': 'rgb(var(--accent-rgb) / <alpha-value>)',
        'on-secondary': 'rgb(var(--on-accent-rgb) / <alpha-value>)',
        error: '#e11d48',
        outline: 'rgb(var(--muted-rgb) / <alpha-value>)',
        'outline-variant': 'rgb(var(--border-rgb) / <alpha-value>)',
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
