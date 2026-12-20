// Dunkler Modus: Status- und Hinweisfarben, die als feste Tailwind-Farben im Code stehen
// (z. B. `bg-red-50`, `text-[#dc2626]`) und nicht aus den Design-Tokens kommen. Auf hellem
// Grund sind sie so gewählt, auf dunklem Grund wären sie unlesbar oder blendend. Diese Tabelle
// ordnet jeder solchen Klasse einen dunklen Wert zu; tailwind.config.js macht daraus Regeln
// unter `html[data-scheme='dark']`. darkOverrides.test.ts stellt sicher, dass im Code keine
// Farbklasse ohne Eintrag (oder ohne ausdrückliche Freigabe in DARK_SAFE_CLASSES) vorkommt.

const text = value => ({ color: value })
const bg = value => ({ 'background-color': value })
const border = value => ({ 'border-color': value })

// Neutrale Töne folgen den Design-Tokens, damit sie zum gewählten Design passen.
const token = name => `rgb(var(--c-${name}))`

const RED_TEXT = '#f87171'
const RED_TEXT_STRONG = '#fca5a5'
const RED_BG = '#3a1a1d'
const RED_BG_HOVER = '#4a1f24'
const RED_LINE = '#7f2a30'
const RED_LINE_SOFT = '#5c2127'

const GREEN_TEXT = '#4ade80'
const GREEN_TEXT_STRONG = '#86efac'
const GREEN_BG = '#10291c'
const GREEN_BG_STRONG = '#153d27'
const GREEN_LINE = '#1f5c3a'

const AMBER_TEXT = '#fcd34d'
const AMBER_BG = '#33270f'
const AMBER_BG_HOVER = '#3f3014'
const AMBER_LINE = '#6b5320'

const BLUE_TEXT = '#93c5fd'
const BLUE_BG = '#142238'
const BLUE_BG_STRONG = '#1a2f4d'
const BLUE_LINE = '#27456f'
const BLUE_LINE_HOVER = '#3b6aa5'

// Je Farbfamilie: Schrift- und Flächenfarben, die zusammen vorkommen (siehe Lesbarkeitstest).
export const DARK_STATUS_PALETTE = {
  red: { text: [RED_TEXT, RED_TEXT_STRONG], backgrounds: [RED_BG, RED_BG_HOVER] },
  green: { text: [GREEN_TEXT, GREEN_TEXT_STRONG], backgrounds: [GREEN_BG, GREEN_BG_STRONG] },
  amber: { text: [AMBER_TEXT], backgrounds: [AMBER_BG, AMBER_BG_HOVER] },
  blue: { text: [BLUE_TEXT], backgrounds: [BLUE_BG, BLUE_BG_STRONG] },
}

export const DARK_COLOR_OVERRIDES = {
  // Rot (Fehler, Gefahr)
  'text-[#dc2626]': text(RED_TEXT),
  'hover:text-[#dc2626]': text(RED_TEXT),
  'text-red-500': text(RED_TEXT),
  'text-red-600': text(RED_TEXT),
  'hover:text-red-600': text(RED_TEXT),
  'text-red-700': text(RED_TEXT_STRONG),
  'text-red-800': text(RED_TEXT_STRONG),
  'bg-red-50': bg(RED_BG),
  'hover:bg-red-50': bg(RED_BG),
  'hover:bg-red-100': bg(RED_BG_HOVER),
  'border-red-100': border(RED_LINE_SOFT),
  'hover:border-red-100': border(RED_LINE_SOFT),
  'border-red-200': border(RED_LINE),
  // Grün (Erfolg, bestätigt)
  'text-[#16a34a]': text(GREEN_TEXT),
  'text-[#188918]': text(GREEN_TEXT),
  'text-green-800': text(GREEN_TEXT_STRONG),
  'text-[#166534]': text(GREEN_TEXT_STRONG),
  'text-[#15803d]': text(GREEN_TEXT_STRONG),
  'hover:text-[#15803d]': text(GREEN_TEXT_STRONG),
  'bg-[#f0faf4]': bg(GREEN_BG),
  'hover:bg-[#f0faf4]': bg(GREEN_BG),
  'bg-green-50': bg(GREEN_BG),
  'bg-[#dcfce7]': bg(GREEN_BG_STRONG),
  'hover:bg-[#dcfce7]': bg(GREEN_BG_STRONG),
  'bg-green-100': bg(GREEN_BG_STRONG),
  'border-[#bbf7d0]': border(GREEN_LINE),
  'border-green-200': border(GREEN_LINE),
  'border-green-100': border(GREEN_LINE),
  // Amber (Hinweis, Warnung)
  'text-amber-800': text(AMBER_TEXT),
  'text-amber-900': text(AMBER_TEXT),
  'text-[#92400e]': text(AMBER_TEXT),
  'text-[#8a4a1a]': text(AMBER_TEXT),
  'text-[#8a5a00]': text(AMBER_TEXT),
  'bg-amber-50': bg(AMBER_BG),
  'hover:bg-amber-50': bg(AMBER_BG_HOVER),
  'bg-[#fffbeb]': bg(AMBER_BG),
  'bg-[#fef3c7]': bg(AMBER_BG),
  'hover:bg-[#fef3c7]': bg(AMBER_BG_HOVER),
  'bg-[#fdf6e8]': bg(AMBER_BG),
  'bg-[#fdf0e8]': bg(AMBER_BG),
  'hover:bg-[#fcecd0]': bg(AMBER_BG_HOVER),
  'border-amber-200': border(AMBER_LINE),
  'border-[#fde68a]': border(AMBER_LINE),
  'border-[#f4c5a8]': border(AMBER_LINE),
  // Blau (Information)
  'text-blue-700': text(BLUE_TEXT),
  'text-blue-800': text(BLUE_TEXT),
  'bg-blue-50': bg(BLUE_BG),
  'bg-blue-100': bg(BLUE_BG_STRONG),
  'border-blue-100': border(BLUE_LINE),
  'hover:border-blue-300': border(BLUE_LINE_HOVER),
  // Violett (Miniteam)
  'text-[#4c1d95]': text('#d8b4fe'),
  'border-[#e9d5ff]': border('#4c3a78'),
  // Grau (neutral): folgt den Design-Tokens
  'bg-slate-100': bg(token('surface-strong')),
  'bg-gray-100': bg(token('surface-strong')),
  'text-slate-700': text(token('body')),
  'text-slate-400': text(token('muted')),
  'text-gray-400': text(token('muted')),
  'text-gray-500': text(token('muted')),
  'border-slate-200': border(token('hairline')),
  'border-gray-300': border(token('hairline-strong')),
  'hover:border-slate-400': border(token('hairline-strong')),
  // Auswahlkästchen: dunkles Stein-Grau wäre auf dunklem Grund unsichtbar
  'accent-[#292524]': { 'accent-color': token('primary') },
}

// Ausdrücklich unverändert: volle Farbflächen mit weißer Schrift, Abdunklungen, Druck/QR-Code
// (muss weiß bleiben) und Knöpfe von Schaltern.
export const DARK_SAFE_CLASSES = [
  'text-white', 'text-black', 'bg-white', 'border-transparent',
  'bg-red-600', 'bg-red-300', 'hover:bg-red-700',
  'bg-blue-600', 'border-blue-600', 'bg-slate-600', 'border-slate-600',
  'bg-green-600', 'bg-[#16a34a]', 'bg-[#188918]', 'bg-[#dc2626]', 'border-[#dc2626]', 'border-[#188918]',
  'bg-[#86efac]', 'bg-[#c4b5fd]',
  'text-amber-500', 'hover:text-amber-500', 'after:bg-white',
]

const escapeClass = name => name.replace(/[^a-zA-Z0-9_-]/g, character => `\\${character}`)

/** Regeln für Tailwinds `addBase`: `html[data-scheme='dark'] .klasse { … }`. */
export function darkOverrideRules() {
  const rules = {}
  for (const [name, declarations] of Object.entries(DARK_COLOR_OVERRIDES)) {
    const hover = name.startsWith('hover:') ? ':hover' : ''
    rules[`html[data-scheme='dark'] .${escapeClass(name)}${hover}`] = declarations
  }
  return rules
}
