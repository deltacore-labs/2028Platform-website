import { describe, expect, it } from 'vitest'
import { formatParentCode, isParentCode, PARENT_CODE_LENGTH, parentCodeShareText } from './parentCode'

describe('parentCode', () => {
  it('hat 8 Stellen', () => {
    expect(PARENT_CODE_LENGTH).toBe(8)
  })

  it('formatiert als 4-4 mit Bindestrich', () => {
    expect(formatParentCode('12345678')).toBe('1234-5678')
    expect(formatParentCode('00000000')).toBe('0000-0000')
  })

  it('lässt ungültige Werte unverändert', () => {
    expect(formatParentCode('123456')).toBe('123456')
    expect(formatParentCode('123456789')).toBe('123456789')
    expect(formatParentCode('abcd5678')).toBe('abcd5678')
  })

  it('erkennt nur genau 8 Ziffern', () => {
    expect(isParentCode('12345678')).toBe(true)
    expect(isParentCode('1234567')).toBe(false)
    expect(isParentCode('123456789')).toBe(false)
    expect(isParentCode('1234 5678')).toBe(false)
    expect(isParentCode(null)).toBe(false)
    expect(isParentCode(12345678)).toBe(false)
  })

  it('baut den Teilen-Text', () => {
    expect(parentCodeShareText('Gruppe Nord', '12345678')).toBe(
      'Elterncode für Gruppe Nord: 1234-5678. In der App beim ersten Start „Ich bin Elternteil“ antippen und den Code eingeben.',
    )
  })
})
