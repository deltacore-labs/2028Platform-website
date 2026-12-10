/** @type {import('tailwindcss').Config} */
// Design tokens follow DESIGN.md (SAP): white/grey bands, one acting blue,
// slate text tiers, 8px controls, 12px media/modals, no pills, no elevation.
const sansStack = ["'72 Brand Variable'", "'Inter Variable'", 'Inter', 'system-ui', 'sans-serif']

export default {
  future: { hoverOnlyWhenSupported: true },
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Acting colour
        primary: '#0057d2',
        'primary-deep': '#0040b0',
        navy: '#022879',
        sky: '#6bc0ff',
        // Surfaces
        canvas: '#f5f6f7', // chrome band – page ground
        'canvas-soft': '#ffffff',
        'canvas-deep': '#022879',
        surface: '#ffffff',
        'surface-strong': '#eaecee', // band
        'surface-dark': '#022879',
        'surface-dark-elevated': '#0040b0',
        band: '#eaecee',
        'band-blue': '#ebf8ff',
        'band-lavender': '#f7f4ff',
        // Text tiers
        ink: '#000000',
        'ink-warm': '#354a5f', // legacy alias → ink-list
        'ink-lead': '#3c3c3c',
        'ink-list': '#354a5f',
        'ink-nav': '#545454',
        body: '#223548',
        muted: '#475e75',
        'muted-soft': '#66798d',
        // Rules
        hairline: '#dde1e5',
        'hairline-soft': '#eaecee',
        'hairline-strong': '#8396a8',
      },
      fontFamily: {
        display: sansStack,
        sans: sansStack,
      },
      borderRadius: {
        lg: '8px',
        xl: '8px',
        '2xl': '12px',
        '3xl': '12px',
        pill: '8px',
      },
    },
  },
  plugins: [],
}
