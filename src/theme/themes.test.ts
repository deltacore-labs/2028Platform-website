import { describe, expect, it } from 'vitest'
import {
  COLOR_TOKENS,
  DEFAULT_SETTINGS,
  THEMES,
  THEME_IDS,
  THEME_STORAGE_KEY,
  applyTheme,
  COLOR_SCHEME_STORAGE_KEY,
  contrastRatio,
  hexToRgb,
  isUsableAccent,
  loadColorScheme,
  loadSettings,
  mix,
  resolveColors,
  resolveScheme,
  saveColorScheme,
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

describe('Dunkler Modus', () => {
  const dark = (id: (typeof THEME_IDS)[number], accent: string | null = null) => resolveColors(id, accent, 'dark')

  it('lässt den hellen Modus unverändert (Weiß auf Akzentflächen)', () => {
    for (const id of THEME_IDS) {
      expect(resolveColors(id, null).canvas).toBe(THEMES[id].colors.canvas)
      expect(resolveColors(id, null, 'light')).toEqual(resolveColors(id, null))
      expect(THEMES[id].colors['on-primary']).toBe('#ffffff')
    }
  })

  it('hat in jedem Design dunkle Flächen und hellen, lesbaren Text', () => {
    for (const id of THEME_IDS) {
      const c = dark(id)
      expect(contrastRatio(c.canvas, '#000000'), `${id} canvas dunkel`).toBeLessThan(2)
      expect(contrastRatio(c.surface, '#000000'), `${id} surface dunkel`).toBeLessThan(2)
      for (const bg of [c.surface, c.canvas, c['surface-strong'], c.band]) {
        expect(contrastRatio(c.ink, bg), `${id} ink`).toBeGreaterThanOrEqual(7)
        expect(contrastRatio(c.body, bg), `${id} body`).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(c.muted, bg), `${id} muted`).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(c['muted-soft'], bg), `${id} muted-soft`).toBeGreaterThanOrEqual(4.0)
        expect(contrastRatio(c['ink-nav'], bg), `${id} ink-nav`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('trägt Links und Akzentflächen: Akzent auf Flächen lesbar, Text auf dem Akzent lesbar', () => {
    for (const id of THEME_IDS) {
      const c = dark(id)
      for (const bg of [c.surface, c.canvas, c['surface-strong']]) {
        expect(contrastRatio(c.primary, bg), `${id} primary auf Fläche`).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrastRatio(c['on-primary'], c.primary), `${id} on-primary`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(c['on-primary'], c['primary-deep']), `${id} on-primary hover`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('grenzt Flächen, Linien und Ränder sichtbar ab', () => {
    for (const id of THEME_IDS) {
      const c = dark(id)
      expect(contrastRatio(c.hairline, c.surface), `${id} hairline`).toBeGreaterThan(1.1)
      expect(contrastRatio(c['hairline-strong'], c.surface), `${id} hairline-strong`).toBeGreaterThanOrEqual(3)
      expect(c.surface).not.toBe(c.canvas)
    }
  })

  it('hellt eine dunkle Akzentfarbe auf, bis sie auf dunklen Flächen lesbar ist', () => {
    const c = dark('sap', '#6d28d9')
    expect(c.primary).not.toBe('#6d28d9')
    expect(contrastRatio(c.primary, c['surface-strong'])).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(c['on-primary'], c.primary)).toBeGreaterThanOrEqual(4.5)
    // eine schon helle Akzentfarbe wird nicht verändert (sie ist auf Weiß aber nicht zulässig, daher nur Kontrolle der Regel)
    for (const accent of ['#0057d2', '#b91c1c', '#0f766e', '#6d28d9']) {
      expect(contrastRatio(dark('sap', accent).primary, dark('sap', accent).surface)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('applyTheme setzt dunkle Farben, data-scheme und color-scheme', () => {
    const root = document.createElement('div')
    applyTheme('sap', null, root, 'dark')
    expect(root.style.getPropertyValue('--c-canvas')).toBe(hexToRgb(resolveColors('sap', null, 'dark').canvas).join(' '))
    expect(root.dataset.scheme).toBe('dark')
    expect(root.style.colorScheme).toBe('dark')
    applyTheme('sap', null, root)
    expect(root.dataset.scheme).toBe('light')
    expect(root.style.colorScheme).toBe('light')
    expect(root.style.getPropertyValue('--c-canvas')).toBe('245 246 247')
  })
})

describe('Farbschema-Wahl', () => {
  it('ist ohne Speicher „system“ und fällt bei Unsinn darauf zurück', () => {
    expect(loadColorScheme(store(null))).toBe('system')
    expect(loadColorScheme(store('lila'))).toBe('system')
    expect(loadColorScheme({ getItem: () => { throw new Error('gesperrt') } })).toBe('system')
  })

  it('liest hell und dunkel', () => {
    expect(loadColorScheme(store('light'))).toBe('light')
    expect(loadColorScheme(store('dark'))).toBe('dark')
  })

  it('schreibt unter dem festen Schlüssel', () => {
    let written: [string, string] | null = null
    saveColorScheme('dark', { setItem: (k, v) => { written = [k, v] } })
    expect(written).toEqual([COLOR_SCHEME_STORAGE_KEY, 'dark'])
    expect(() => saveColorScheme('dark', { setItem: () => { throw new Error('voll') } })).not.toThrow()
  })

  it('löst „system“ nach der Geräteeinstellung auf, hell/dunkel gelten fest', () => {
    expect(resolveScheme('system', true)).toBe('dark')
    expect(resolveScheme('system', false)).toBe('light')
    expect(resolveScheme('light', true)).toBe('light')
    expect(resolveScheme('dark', false)).toBe('dark')
  })
})
