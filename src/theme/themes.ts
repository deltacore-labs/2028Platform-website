// Design-Presets für das Admin-Panel. Jedes Design ist ein Satz CSS-Variablen
// (Farben als "r g b"-Tripel, damit Tailwind-Deckkraft wie `bg-ink/25` weiter geht),
// die tailwind.config.js als Farben/Radien/Schrift ausliest.

export const COLOR_TOKENS = [
  'primary', 'primary-deep', 'navy', 'sky',
  'canvas', 'canvas-soft', 'canvas-deep',
  'surface', 'surface-strong', 'surface-dark', 'surface-dark-elevated',
  'band', 'band-blue', 'band-lavender',
  'ink', 'ink-warm', 'ink-lead', 'ink-list', 'ink-nav', 'body', 'muted', 'muted-soft',
  'hairline', 'hairline-soft', 'hairline-strong',
] as const

export type ColorToken = (typeof COLOR_TOKENS)[number]
export type ThemeColors = Record<ColorToken, string>

export type ThemeId = 'sap' | 'uber' | 'gamma' | 'paypal' | 'mydealz'

export interface Radii {
  /** Eingabefelder, kleine Elemente (`rounded-lg`) */
  lg: string
  /** Navigation, Karten (`rounded-xl`) */
  xl: string
  /** Dialoge, Medien (`rounded-2xl`, `rounded-3xl`) */
  card: string
  /** Buttons (`rounded-pill`) */
  pill: string
}

export interface Theme {
  id: ThemeId
  label: string
  description: string
  colors: ThemeColors
  radii: Radii
  font: string
}

const inter = "'Inter Variable', Inter, system-ui, sans-serif"

const sapColors: ThemeColors = {
  primary: '#0057d2',
  'primary-deep': '#0040b0',
  navy: '#022879',
  sky: '#6bc0ff',
  canvas: '#f5f6f7',
  'canvas-soft': '#ffffff',
  'canvas-deep': '#022879',
  surface: '#ffffff',
  'surface-strong': '#eaecee',
  'surface-dark': '#022879',
  'surface-dark-elevated': '#0040b0',
  band: '#eaecee',
  'band-blue': '#ebf8ff',
  'band-lavender': '#f7f4ff',
  ink: '#000000',
  'ink-warm': '#354a5f',
  'ink-lead': '#3c3c3c',
  'ink-list': '#354a5f',
  'ink-nav': '#545454',
  body: '#223548',
  muted: '#475e75',
  'muted-soft': '#66798d',
  hairline: '#dde1e5',
  'hairline-soft': '#eaecee',
  'hairline-strong': '#8396a8',
}

export const THEMES: Record<ThemeId, Theme> = {
  sap: {
    id: 'sap',
    label: 'SAP',
    description: 'Weiß und Grau mit einem klaren Blau. Ruhig, flach, eckig.',
    colors: sapColors,
    radii: { lg: '8px', xl: '8px', card: '12px', pill: '8px' },
    font: `'72 Brand Variable', ${inter}`,
  },
  uber: {
    id: 'uber',
    label: 'Uber',
    description: 'Schwarz auf Weiß, neutrale Grautöne, runde Pillen-Buttons.',
    colors: {
      ...sapColors,
      primary: '#000000',
      'primary-deep': '#282828',
      navy: '#000000',
      sky: '#276ef1',
      canvas: '#f3f3f3',
      'canvas-deep': '#000000',
      'surface-strong': '#e2e2e2',
      'surface-dark': '#000000',
      'surface-dark-elevated': '#282828',
      band: '#efefef',
      'band-blue': '#efefef',
      'band-lavender': '#f3f3f3',
      'ink-warm': '#4b4b4b',
      'ink-lead': '#333333',
      'ink-list': '#4b4b4b',
      'ink-nav': '#4b4b4b',
      body: '#333333',
      muted: '#5e5e5e',
      'muted-soft': '#6f6f6f',
      hairline: '#e2e2e2',
      'hairline-soft': '#efefef',
      'hairline-strong': '#949494',
    },
    radii: { lg: '8px', xl: '12px', card: '16px', pill: '999px' },
    font: `UberMoveText, UberMove, ${inter}`,
  },
  gamma: {
    id: 'gamma',
    label: 'Gamma',
    description: 'Tiefblau mit hellen Eisflächen und großzügigen Rundungen.',
    colors: {
      ...sapColors,
      primary: '#0540ad',
      'primary-deep': '#0b2e79',
      navy: '#002253',
      sky: '#2c88f7',
      canvas: '#f3f8fe',
      'canvas-deep': '#002253',
      'surface-strong': '#dee7fc',
      'surface-dark': '#002253',
      'surface-dark-elevated': '#0b2e79',
      band: '#ebf3fe',
      'band-blue': '#e3edfd',
      'band-lavender': '#f3f8fe',
      ink: '#002253',
      'ink-warm': '#252527',
      'ink-lead': '#252527',
      'ink-list': '#252527',
      'ink-nav': '#5f6470',
      body: '#252527',
      muted: '#66666b',
      'muted-soft': '#707076',
      hairline: '#dfdfe0',
      'hairline-soft': '#ececed',
      'hairline-strong': '#8b8b90',
    },
    radii: { lg: '8px', xl: '12px', card: '16px', pill: '24px' },
    font: `'PP Mori', 'ES Build', ${inter}`,
  },
  paypal: {
    id: 'paypal',
    label: 'PayPal',
    description: 'Schwarz mit kühlen Blaugrau-Flächen, große Rundungen, Pillen.',
    colors: {
      ...sapColors,
      primary: '#000000',
      'primary-deep': '#2c2e2f',
      navy: '#001c64',
      sky: '#60cdff',
      canvas: '#f0f2f9',
      'canvas-deep': '#001c64',
      'surface-strong': '#e3e6f1',
      'surface-dark': '#001c64',
      'surface-dark-elevated': '#002991',
      band: '#e8ebf5',
      'band-blue': '#e8ebf5',
      'band-lavender': '#f0f2f9',
      'ink-warm': '#2c2e2f',
      'ink-lead': '#2c2e2f',
      'ink-list': '#2c2e2f',
      'ink-nav': '#545d68',
      body: '#2c2e2f',
      muted: '#545d68',
      'muted-soft': '#696969',
      hairline: '#dfe2ec',
      'hairline-soft': '#e8ebf5',
      'hairline-strong': '#929496',
    },
    radii: { lg: '12px', xl: '16px', card: '25px', pill: '999px' },
    font: `'PayPal Pro', Plain, ${inter}`,
  },
  mydealz: {
    id: 'mydealz',
    label: 'mydealz',
    description: 'Kräftiges Grün auf hellgrauem Grund, kompakt wie ein Deal-Feed.',
    colors: {
      ...sapColors,
      // Marken-Grün (#30a83c) ist auf Weiß zu hell für Text; hier abgedunkelt.
      primary: '#1d8529',
      'primary-deep': '#156b1f',
      navy: '#0e4a18',
      sky: '#7fd48a',
      canvas: '#f3f5f7',
      'canvas-deep': '#0e4a18',
      'surface-strong': '#e8ebee',
      'surface-dark': '#0e4a18',
      'surface-dark-elevated': '#156b1f',
      band: '#eceff2',
      'band-blue': '#defde4',
      'band-lavender': '#f3f5f7',
      'ink-warm': '#3b3d40',
      'ink-lead': '#3b3d40',
      'ink-list': '#3b3d40',
      'ink-nav': '#6b6d70',
      body: '#3b3d40',
      muted: '#6b6d70',
      'muted-soft': '#74767a',
      hairline: '#dfe1e4',
      'hairline-soft': '#eceff2',
      'hairline-strong': '#9ea0a3',
    },
    radii: { lg: '8px', xl: '8px', card: '8px', pill: '999px' },
    font: `'Averta CY', ${inter}`,
  },
}

export const THEME_IDS = Object.keys(THEMES) as ThemeId[]
export const DEFAULT_THEME_ID: ThemeId = 'sap'

// ───────────────────────── Farb-Helfer ─────────────────────────

type Rgb = [number, number, number]

const HEX_RE = /^#[0-9a-f]{6}$/i

export function isHexColor(value: string): boolean {
  return HEX_RE.test(value)
}

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbToHex([r, g, b]: Rgb): string {
  return '#' + [r, g, b].map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
}

/** Mischt `hex` mit `other`; `amount` = Anteil von `other` (0–1). */
export function mix(hex: string, other: string, amount: number): string {
  const a = hexToRgb(hex)
  const b = hexToRgb(other)
  return rgbToHex(a.map((v, i) => v + (b[i] - v) * amount) as Rgb)
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Mindestkontrast der Akzentfarbe zu Weiß: Sie trägt weißen Text und dient selbst als Linkfarbe. */
export const MIN_ACCENT_CONTRAST = 4.5

export function isUsableAccent(hex: string): boolean {
  return isHexColor(hex) && contrastRatio(hex, '#ffffff') >= MIN_ACCENT_CONTRAST
}

/** Farben eines Designs, optional mit eigener Akzentfarbe (abgeleitet: dunkle Variante und Hintergrundton). */
export function resolveColors(themeId: ThemeId, accent: string | null): ThemeColors {
  const colors = { ...THEMES[themeId].colors }
  if (accent && isUsableAccent(accent)) {
    colors.primary = accent.toLowerCase()
    colors['primary-deep'] = mix(accent, '#000000', 0.22)
    colors['band-blue'] = mix(accent, '#ffffff', 0.92)
  }
  return colors
}

// ───────────────────────── Anwenden & Speichern ─────────────────────────

const tripel = (hex: string) => hexToRgb(hex).join(' ')

export function applyTheme(themeId: ThemeId, accent: string | null, root: HTMLElement = document.documentElement): void {
  const theme = THEMES[themeId]
  const colors = resolveColors(themeId, accent)
  for (const token of COLOR_TOKENS) root.style.setProperty(`--c-${token}`, tripel(colors[token]))
  root.style.setProperty('--r-lg', theme.radii.lg)
  root.style.setProperty('--r-xl', theme.radii.xl)
  root.style.setProperty('--r-card', theme.radii.card)
  root.style.setProperty('--r-pill', theme.radii.pill)
  root.style.setProperty('--font-sans', theme.font)
  root.dataset.theme = themeId
}

export interface ThemeSettings {
  theme: ThemeId
  /** Eigene Akzentfarbe als `#rrggbb`; `null` = Farbe des Designs */
  accent: string | null
}

export const DEFAULT_SETTINGS: ThemeSettings = { theme: DEFAULT_THEME_ID, accent: null }

export const THEME_STORAGE_KEY = 'rom2028.theme'

export function loadSettings(storage: Pick<Storage, 'getItem'> = localStorage): ThemeSettings {
  try {
    const raw = storage.getItem(THEME_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>
    const theme = THEME_IDS.includes(parsed.theme as ThemeId) ? (parsed.theme as ThemeId) : DEFAULT_THEME_ID
    const accent = typeof parsed.accent === 'string' && isUsableAccent(parsed.accent) ? parsed.accent.toLowerCase() : null
    return { theme, accent }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: ThemeSettings, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(THEME_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Privater Modus o. Ä.: Design gilt dann nur für diese Sitzung.
  }
}
