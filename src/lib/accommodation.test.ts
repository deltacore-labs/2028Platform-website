import { describe, expect, it } from 'vitest'
import { validateAccommodation, type AccommodationForm } from './accommodation'

const empty: AccommodationForm = { name: '', address: '', phone: '', lat: '', lng: '' }
const form = (over: Partial<AccommodationForm>): AccommodationForm => ({ ...empty, ...over })

describe('validateAccommodation', () => {
  it('akzeptiert ein leeres Formular als lauter null', () => {
    expect(validateAccommodation(empty)).toEqual({
      ok: true,
      value: { name: null, address: null, phone: null, lat: null, lng: null },
    })
  })

  it('trimmt und macht Nur-Leerzeichen-Felder zu null', () => {
    const r = validateAccommodation(form({ name: '  Hotel Roma ', address: '   ', phone: ' ' }))
    expect(r).toEqual({ ok: true, value: { name: 'Hotel Roma', address: null, phone: null, lat: null, lng: null } })
  })

  it('erlaubt Name bis 120, Adresse bis 300, Telefon bis 40 Zeichen', () => {
    expect(validateAccommodation(form({ name: 'a'.repeat(120), address: 'a'.repeat(300), phone: '1'.repeat(40) })).ok).toBe(true)
  })

  it('lehnt zu lange Felder ab', () => {
    const r = validateAccommodation(form({ name: 'a'.repeat(121), address: 'a'.repeat(301), phone: '1'.repeat(41) }))
    expect(r).toEqual({
      ok: false,
      errors: { name: 'Höchstens 120 Zeichen', address: 'Höchstens 300 Zeichen', phone: 'Höchstens 40 Zeichen' },
    })
  })

  it('zählt die Länge nach dem Trimmen', () => {
    expect(validateAccommodation(form({ name: ` ${'a'.repeat(120)} ` })).ok).toBe(true)
  })

  it('prüft die erlaubten Telefonzeichen', () => {
    expect(validateAccommodation(form({ phone: '+39 06/123-45 (0)' })).ok).toBe(true)
    expect(validateAccommodation(form({ phone: 'abc' }))).toEqual({
      ok: false,
      errors: { phone: 'Nur Ziffern und + ( ) / - erlaubt' },
    })
  })

  it('nimmt deutsche Dezimalkommas bei Koordinaten', () => {
    const r = validateAccommodation(form({ lat: '41,9028', lng: '12,4964' }))
    expect(r).toEqual({ ok: true, value: { name: null, address: null, phone: null, lat: 41.9028, lng: 12.4964 } })
  })

  it('verlangt Koordinaten nur gemeinsam', () => {
    const msg = 'Breiten- und Längengrad nur gemeinsam angeben'
    expect(validateAccommodation(form({ lat: '41.9' }))).toEqual({ ok: false, errors: { lng: msg } })
    expect(validateAccommodation(form({ lng: '12.5' }))).toEqual({ ok: false, errors: { lat: msg } })
  })

  it('lehnt Koordinaten außerhalb des Bereichs oder Nichtzahlen ab', () => {
    expect(validateAccommodation(form({ lat: '91', lng: '12' }))).toEqual({
      ok: false,
      errors: { lat: 'Zwischen -90 und 90' },
    })
    expect(validateAccommodation(form({ lat: '41', lng: '181' }))).toEqual({
      ok: false,
      errors: { lng: 'Zwischen -180 und 180' },
    })
    expect(validateAccommodation(form({ lat: 'abc', lng: '12' }))).toEqual({
      ok: false,
      errors: { lat: 'Bitte eine Zahl eingeben' },
    })
  })
})
