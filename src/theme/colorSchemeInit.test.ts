import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { COLOR_SCHEME_STORAGE_KEY } from './themes'

const root = resolve(__dirname, '../..')
const html = readFileSync(resolve(root, 'index.html'), 'utf8')
const headers = readFileSync(resolve(root, 'public/_headers'), 'utf8')

describe('Content Security Policy und Dunkelmodus-Startskript', () => {
  it('erlaubt keine Inline-Skripte (script-src ohne unsafe-inline)', () => {
    const scriptSrc = headers.match(/script-src([^;]*);/)?.[1] ?? ''
    expect(scriptSrc).not.toContain("'unsafe-inline'")
  })

  it('index.html enthält kein Inline-Skript, jedes <script> hat ein src', () => {
    const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map(match => match[1])
    expect(scripts.length).toBeGreaterThan(0)
    for (const attributes of scripts) expect(attributes, `<script${attributes}>`).toMatch(/\bsrc=/)
  })

  it('lädt das Startskript früh und ohne defer/async/module, damit nichts aufblitzt', () => {
    const tag = html.match(/<script\b[^>]*color-scheme-init\.js[^>]*>/)?.[0] ?? ''
    expect(tag).not.toBe('')
    expect(tag).not.toMatch(/\b(defer|async|type="module")/)
    expect(html.indexOf(tag)).toBeLessThan(html.indexOf('/src/main.tsx'))
  })
})

describe('public/color-scheme-init.js', () => {
  const code = () => readFileSync(resolve(root, 'public/color-scheme-init.js'), 'utf8')
  const run = (saved: string | null, systemDark: boolean) => {
    localStorage.clear()
    if (saved) localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, saved)
    window.matchMedia = (() => ({ matches: systemDark })) as unknown as typeof window.matchMedia
    new Function(code())()
  }

  afterEach(() => {
    localStorage.clear()
    const root = document.documentElement
    delete root.dataset.scheme
    root.removeAttribute('style')
  })

  it('setzt bei gespeichertem „dark“ das dunkle Schema', () => {
    run('dark', false)
    expect(document.documentElement.dataset.scheme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('folgt ohne Wahl der Geräteeinstellung', () => {
    run(null, true)
    expect(document.documentElement.dataset.scheme).toBe('dark')
  })

  it('bleibt bei „light“ hell, auch wenn das Gerät dunkel ist', () => {
    run('light', true)
    expect(document.documentElement.dataset.scheme).toBeUndefined()
  })

  it('bleibt ohne Wahl und bei hellem Gerät hell', () => {
    run(null, false)
    expect(document.documentElement.dataset.scheme).toBeUndefined()
  })

  it('stürzt nicht ab, wenn der Speicher gesperrt ist', () => {
    const original = Storage.prototype.getItem
    Storage.prototype.getItem = () => { throw new Error('gesperrt') }
    try {
      expect(() => run(null, false)).not.toThrow()
    } finally {
      Storage.prototype.getItem = original
    }
  })
})
