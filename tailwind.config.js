/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./client/index.html', './client/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Semantic tokens driven by CSS variables (see client/src/theme/tokens.css).
        background: 'rgb(var(--c-background) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        'surface-subtle': 'rgb(var(--c-surface-subtle) / <alpha-value>)',
        text: 'rgb(var(--c-text) / <alpha-value>)',
        'text-muted': 'rgb(var(--c-text-muted) / <alpha-value>)',
        border: 'rgb(var(--c-border) / <alpha-value>)',
        primary: {
          DEFAULT: 'rgb(var(--c-primary) / <alpha-value>)',
          strong: 'rgb(var(--c-primary-strong) / <alpha-value>)',
          foreground: 'rgb(var(--c-primary-foreground) / <alpha-value>)',
        },
        sidebar: {
          DEFAULT: 'rgb(var(--c-sidebar) / <alpha-value>)',
          foreground: 'rgb(var(--c-sidebar-foreground) / <alpha-value>)',
          muted: 'rgb(var(--c-sidebar-muted) / <alpha-value>)',
        },
        'accent-earth': 'rgb(var(--c-accent-earth) / <alpha-value>)',
        info: 'rgb(var(--c-info) / <alpha-value>)',
        success: 'rgb(var(--c-success) / <alpha-value>)',
        warning: 'rgb(var(--c-warning) / <alpha-value>)',
        danger: 'rgb(var(--c-danger) / <alpha-value>)',
        ring: 'rgb(var(--c-ring) / <alpha-value>)',
      },
      boxShadow: Object.fromEntries(['sm','md','lg','xl'].map(level => [level, `var(--shadow-${level})`])),
      backgroundImage: { brand: 'var(--gradient-brand)', panel: 'var(--gradient-panel)' },
      transitionTimingFunction: { enter: 'var(--ease-enter)', press: 'var(--ease-press)' },
      opacity: { 8: '.08', 12: '.12', 15: '.15', 85: '.85' },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        arabic: ['"Noto Sans Arabic"', 'Tahoma', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        card: '16px',
        control: '11px',
      },
      fontVariantNumeric: {
        tabular: 'tabular-nums',
      },
      transitionDuration: {
        fast: '120ms',
        standard: '190ms',
        medium: '260ms',
        route: '210ms',
        exit: '180ms',
      },
    },
  },
  plugins: [],
};
