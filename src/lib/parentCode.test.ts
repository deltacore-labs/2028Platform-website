import { describe, expect, it } from 'vitest'
import { INVITE_CODE_LENGTH } from './inviteCode'
import { formatParentCode, isParentCode, PARENT_CODE_LENGTH, parentCodeQrPayload, parentCodeShareText } from './parentCode'

describe('parentCode', () => {
  it('hat 6 Stellen, genau wie der Einladungscode', () => {
    expect(PARENT_CODE_LENGTH).toBe(6)
    expect(PARENT_CODE_LENGTH).toBe(INVITE_CODE_LENGTH)
  })

  it('formatiert als 3-3 mit Bindestrich', () => {
    expect(formatParentCode('123456')).toBe('123-456')
    expect(formatParentCode('000000')).toBe('000-000')
  })

  it('lässt ungültige Werte unverändert', () => {
    expect(formatParentCode('12345')).toBe('12345')
    expect(formatParentCode('12345678')).toBe('12345678')
    expect(formatParentCode('abc456')).toBe('abc456')
  })

  it('erkennt nur genau 6 Ziffern', () => {
    expect(isParentCode('123456')).toBe(true)
    expect(isParentCode('12345')).toBe(false)
    expect(isParentCode('1234567')).toBe(false)
    expect(isParentCode('12345678')).toBe(false)
    expect(isParentCode('123 456')).toBe(false)
    expect(isParentCode(null)).toBe(false)
    expect(isParentCode(123456)).toBe(false)
  })

  it('baut den Teilen-Text', () => {
    expect(parentCodeShareText('Gruppe Nord', '123456')).toBe(
      'Elterncode für Gruppe Nord: 123-456. In der App beim ersten Start „Ich bin Elternteil“ antippen und den Code eingeben.',
    )
  })

  it('baut den QR-Inhalt als Link mit kind=parent', () => {
    expect(parentCodeQrPayload('123456')).toBe('rom2028://join?code=123456&kind=parent')
  })
})
