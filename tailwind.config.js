import plugin from 'tailwindcss/plugin'
import { darkOverrideRules } from './src/theme/darkOverrides.js'

/** @type {import('tailwindcss').Config} */
// Das Design ist wechselbar (Admin → Darstellung). Die Werte stehen in src/theme/themes.ts;
// SAP (DESIGN.md) ist das Standard-Design. Hier stehen nur die Token-Namen.
const colorTokens = [
  'primary', 'primary-deep', 'navy', 'sky',
  'canvas', 'canvas-soft', 'canvas-deep',
  'surface', 'surface-strong', 'surface-dark', 'surface-dark-elevated',
  'band', 'band-blue', 'band-lavender',
  'ink', 'ink-warm', 'ink-lead', 'ink-list', 'ink-nav', 'body', 'muted', 'muted-soft',
  'hairline', 'hairline-soft', 'hairline-strong',
  'on-primary',
]
const sansStack = ['var(--font-sans)']

export default {
  future: { hoverOnlyWhenSupported: true },
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Farben und Radien kommen aus CSS-Variablen, die src/theme/themes.ts je Design setzt.
      colors: Object.fromEntries(colorTokens.map(token => [token, `rgb(var(--c-${token}) / <alpha-value>)`])),
      fontFamily: {
        display: sansStack,
        sans: sansStack,
      },
      borderRadius: {
        lg: 'var(--r-lg)',
        xl: 'var(--r-xl)',
        '2xl': 'var(--r-card)',
        '3xl': 'var(--r-card)',
        pill: 'var(--r-pill)',
      },
    },
  },
  // Dunkler Modus: Status-Farben (Rot, Grün, Amber, …) – siehe src/theme/darkOverrides.js.
  plugins: [plugin(({ addBase }) => addBase(darkOverrideRules()))],
}
