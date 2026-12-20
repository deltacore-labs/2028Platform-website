import { describe, expect, it } from 'vitest'
import { DARK_COLOR_OVERRIDES, DARK_SAFE_CLASSES, DARK_STATUS_PALETTE, darkOverrideRules } from './darkOverrides.js'
import { contrastRatio, resolveColors } from './themes'

// Alle Quelldateien (ohne Tests) als Text, um die verwendeten Farbklassen zu finden.
const sources = import.meta.glob('../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const appSources = Object.entries(sources).filter(([path]) => !path.includes('.test.'))

const COLOR_CLASS = /(?<![\w-])((?:[a-z-]+:)*(?:bg|text|border|ring|from|to|via|divide|placeholder|fill|stroke|outline|accent|caret|decoration)-(?:white|black|transparent|(?:red|green|amber|yellow|orange|blue|gray|slate|emerald|rose|sky|indigo|violet|purple|neutral|zinc|stone|lime|teal|cyan|fuchsia|pink)-\d+|\[#[0-9a-fA-F]{3,8}\]))(?![\w/-])/g

const handled = new Set([...Object.keys(DARK_COLOR_OVERRIDES), ...DARK_SAFE_CLASSES])

describe('Dunkler Modus: feste Farbklassen', () => {
  it('liest überhaupt Quelldateien', () => {
    expect(appSources.length).toBeGreaterThan(20)
  })

  it('jede im Code verwendete Farbklasse hat einen dunklen Wert oder ist ausdrücklich freigegeben', () => {
    const missing = new Map<string, string[]>()
    for (const [path, code] of appSources) {
      for (const match of code.matchAll(COLOR_CLASS)) {
        const name = match[1]
        if (!handled.has(name)) missing.set(name, [...(missing.get(name) ?? []), path.split('/').pop()!])
      }
    }
    expect([...missing].map(([name, files]) => `${name} (${[...new Set(files)].join(', ')})`)).toEqual([])
  })

  it('hat keine Einträge, die nirgends mehr verwendet werden', () => {
    const used = new Set<string>()
    for (const [, code] of appSources) for (const match of code.matchAll(COLOR_CLASS)) used.add(match[1])
    const unused = Object.keys(DARK_COLOR_OVERRIDES).filter(name => !used.has(name))
    expect(unused).toEqual([])
  })

  it('erzeugt Regeln nur unter dem dunklen Schema, mit maskierten Klassennamen und :hover für hover:-Klassen', () => {
    const rules = darkOverrideRules()
    expect(rules["html[data-scheme='dark'] .bg-red-50"]).toEqual({ 'background-color': expect.any(String) })
    expect(rules["html[data-scheme='dark'] .text-\\[\\#dc2626\\]"]).toBeDefined()
    expect(rules["html[data-scheme='dark'] .hover\\:bg-red-100:hover"]).toBeDefined()
    for (const selector of Object.keys(rules)) expect(selector.startsWith("html[data-scheme='dark'] .")).toBe(true)
  })
})

describe('Dunkler Modus: Lesbarkeit der Status-Farben', () => {
  const surface = resolveColors('sap', null, 'dark').surface

  it.each(Object.entries(DARK_STATUS_PALETTE))('%s: Schrift ist auf Fläche und eigenen Tönungen mindestens 4,5:1 lesbar', (_family, { text, backgrounds }) => {
    for (const color of text) {
      for (const background of [surface, ...backgrounds]) {
        expect(contrastRatio(color, background), `${color} auf ${background}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it.each(Object.entries(DARK_STATUS_PALETTE))('%s: Tönungen setzen sich von der Fläche ab, bleiben aber dunkel', (_family, { backgrounds }) => {
    for (const tint of backgrounds) {
      expect(tint).not.toBe(surface)
      expect(contrastRatio(tint, '#000000')).toBeLessThan(2.2)
    }
  })

  it('verwendet für Text nur Werte aus der Palette oder Design-Tokens', () => {
    const allowed = new Set(Object.values(DARK_STATUS_PALETTE).flatMap(family => family.text))
    for (const [name, declarations] of Object.entries(DARK_COLOR_OVERRIDES)) {
      const color = declarations.color
      if (!color || color.startsWith('rgb(var(--c-')) continue
      if (color === '#d8b4fe') continue // Violett (Miniteam) hat keine eigene Tönung; steht auf Fläche/Band
      expect(allowed.has(color), `${name} → ${color}`).toBe(true)
    }
    expect(contrastRatio('#d8b4fe', surface)).toBeGreaterThanOrEqual(4.5)
  })
})
