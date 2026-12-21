import { describe, expect, it } from 'vitest'
import { INVITE_CODE_LENGTH } from './inviteCode'
import {
  DEFAULT_LINK_BASE_URL,
  formatParentCode,
  isParentCode,
  linkBaseUrl,
  PARENT_CODE_LENGTH,
  parentCodeQrPayload,
  parentCodeShareText,
  parentLink,
} from './parentCode'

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

  it('nimmt rom2028-app.deltacorelabs.de als Link-Basis, wenn nichts gesetzt ist', () => {
    expect(DEFAULT_LINK_BASE_URL).toBe('https://rom2028-app.deltacorelabs.de')
    expect(linkBaseUrl(undefined)).toBe('https://rom2028-app.deltacorelabs.de')
    expect(linkBaseUrl('')).toBe('https://rom2028-app.deltacorelabs.de')
    expect(linkBaseUrl('   ')).toBe('https://rom2028-app.deltacorelabs.de')
  })

  it('entfernt abschließende Schrägstriche der Link-Basis', () => {
    expect(linkBaseUrl('https://links.example.test/')).toBe('https://links.example.test')
    expect(linkBaseUrl('https://links.example.test//')).toBe('https://links.example.test')
  })

  it('baut den Elternlink nur aus einem gültigen Code', () => {
    expect(parentLink('123456')).toBe('https://rom2028-app.deltacorelabs.de/e/123456')
    expect(parentLink('123456', 'https://links.example.test')).toBe('https://links.example.test/e/123456')
    expect(parentLink('12345')).toBeNull()
    expect(parentLink('123-456')).toBeNull()
    expect(parentLink('../x')).toBeNull()
  })

  it('baut den Teilen-Text mit Gruppenname, Code und Link', () => {
    const text = parentCodeShareText('Gruppe Nord', '123456')
    expect(text).toBe(
      'Elterncode für Gruppe Nord: 123-456\n\n' +
        'Link zum Öffnen in der App (ohne App geht es zum Store):\n' +
        'https://rom2028-app.deltacorelabs.de/e/123456\n\n' +
        'Oder in der App den Code 123-456 im Feld für den Gruppen-Code eingeben.',
    )
    expect(text).not.toContain('Ich bin Elternteil')
  })

  it('lässt den Link im Teilen-Text weg, wenn der Code ungültig ist', () => {
    expect(parentCodeShareText('Gruppe Nord', '12345')).not.toContain('https://')
  })

  it('baut den QR-Inhalt als Link mit kind=parent', () => {
    expect(parentCodeQrPayload('123456')).toBe('rom2028://join?code=123456&kind=parent')
  })
})
