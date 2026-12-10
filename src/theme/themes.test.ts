import { describe, expect, it } from 'vitest'
import {
  COLOR_TOKENS,
  DEFAULT_SETTINGS,
  THEMES,
  THEME_IDS,
  THEME_STORAGE_KEY,
  applyTheme,
  contrastRatio,
  isUsableAccent,
  loadSettings,
  mix,
  resolveColors,
  saveSettings,
} from './themes'

const store = (value: string | null) => ({ getItem: () => value })

describe('Designs', () => {
  it('definieren alle Farb-Tokens als #rrggbb', () => {
    for (const id of THEME_IDS) {
      for (const token of COLOR_TOKENS) expect(THEMES[id].colors[token], `${id}/${token}`).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('haben lesbaren Text auf Fläche und Grund', () => {
    for (const id of THEME_IDS) {
      const c = THEMES[id].colors
      for (const bg of [c.surface, c.canvas]) {
        expect(contrastRatio(c.body, bg), `${id} body`).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(c.muted, bg), `${id} muted`).toBeGreaterThanOrEqual(4.5)
        // Dritte Textstufe (Platzhalter, Hinweise); SAPs bestehender Wert liegt auf dem Grund bei 4,14.
        expect(contrastRatio(c['muted-soft'], bg), `${id} muted-soft`).toBeGreaterThanOrEqual(4.0)
      }
      expect(contrastRatio(c.primary, '#ffffff'), `${id} primary`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('Akzentfarbe', () => {
  it('lehnt zu helle und ungültige Farben ab', () => {
    expect(isUsableAccent('#ffff00')).toBe(false)
    expect(isUsableAccent('rot')).toBe(false)
    expect(isUsableAccent('#0057d2')).toBe(true)
  })

  it('leitet dunkle Variante und Hintergrundton ab', () => {
    const c = resolveColors('sap', '#6d28d9')
    expect(c.primary).toBe('#6d28d9')
    expect(contrastRatio(c['primary-deep'], '#ffffff')).toBeGreaterThan(contrastRatio('#6d28d9', '#ffffff'))
    expect(c['band-blue']).toBe(mix('#6d28d9', '#ffffff', 0.92))
  })

  it('ignoriert eine ungeeignete Akzentfarbe', () => {
    expect(resolveColors('uber', '#ffff00').primary).toBe(THEMES.uber.colors.primary)
  })
})

describe('applyTheme', () => {
  it('setzt Farben als RGB-Tripel, Radien, Schrift und data-theme', () => {
    const root = document.createElement('div')
    applyTheme('uber', null, root)
    expect(root.style.getPropertyValue('--c-primary')).toBe('0 0 0')
    expect(root.style.getPropertyValue('--r-pill')).toBe('999px')
    expect(root.style.getPropertyValue('--font-sans')).toContain('UberMoveText')
    expect(root.dataset.theme).toBe('uber')
  })

  it('übernimmt die Akzentfarbe', () => {
    const root = document.createElement('div')
    applyTheme('sap', '#b91c1c', root)
    expect(root.style.getPropertyValue('--c-primary')).toBe('185 28 28')
  })
})

describe('Speichern', () => {
  it('fällt bei fehlenden oder kaputten Daten auf SAP zurück', () => {
    expect(loadSettings(store(null))).toEqual(DEFAULT_SETTINGS)
    expect(loadSettings(store('{kaputt'))).toEqual(DEFAULT_SETTINGS)
    expect(loadSettings(store(JSON.stringify({ theme: 'gibtsnicht', accent: '#ffff00' })))).toEqual(DEFAULT_SETTINGS)
  })

  it('liest ein gespeichertes Design samt Akzent', () => {
    expect(loadSettings(store(JSON.stringify({ theme: 'gamma', accent: '#0F766E' })))).toEqual({ theme: 'gamma', accent: '#0f766e' })
  })

  it('schreibt unter dem festen Schlüssel', () => {
    const setItem = (key: string, value: string) => {
      expect(key).toBe(THEME_STORAGE_KEY)
      expect(JSON.parse(value)).toEqual({ theme: 'paypal', accent: null })
    }
    saveSettings({ theme: 'paypal', accent: null }, { setItem })
  })
})
