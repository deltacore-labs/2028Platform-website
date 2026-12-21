import { describe, expect, it } from 'vitest'
import { formatInviteCode, INVITE_CODE_LENGTH, inviteCodeShareText, isInviteCode, normalizeInviteCode } from './inviteCode'

describe('inviteCode', () => {
  it('hat 6 Stellen', () => {
    expect(INVITE_CODE_LENGTH).toBe(6)
  })

  it('formatiert als 3+3', () => {
    expect(formatInviteCode('123456')).toBe('123 456')
    expect(formatInviteCode('000000')).toBe('000 000')
  })

  it('lässt ungültige Werte unverändert', () => {
    expect(formatInviteCode('1234567890')).toBe('1234567890')
    expect(formatInviteCode('1234')).toBe('1234')
    expect(formatInviteCode('abc123')).toBe('abc123')
  })

  it('normalisiert Leerzeichen und Bindestriche', () => {
    expect(normalizeInviteCode('123 456')).toBe('123456')
    expect(normalizeInviteCode(' 123-456 ')).toBe('123456')
    expect(normalizeInviteCode('123456')).toBe('123456')
  })

  it('lehnt falsche Länge und Nicht-Ziffern ab', () => {
    expect(normalizeInviteCode('12345')).toBeNull()
    expect(normalizeInviteCode('1234567')).toBeNull()
    expect(normalizeInviteCode('12345678')).toBeNull()
    expect(normalizeInviteCode('123 45a')).toBeNull()
    expect(normalizeInviteCode('')).toBeNull()
    expect(normalizeInviteCode(null)).toBeNull()
    expect(normalizeInviteCode(123456)).toBeNull()
  })

  it('prüft beim Beitreten/Anzeigen kein Muster', () => {
    for (const code of ['111111', '123456', '654321', '000000']) {
      expect(isInviteCode(code)).toBe(true)
      expect(normalizeInviteCode(code)).toBe(code)
    }
  })

  it('baut den Teilen-Text mit Gruppenname und Code', () => {
    expect(inviteCodeShareText('Gruppe Nord', '123456')).toBe(
      'Beitrittscode für Gruppe Nord: 123 456\n\n' +
        'In der App beim ersten Start den Code im Feld für den Gruppen-Code eingeben oder den QR-Code scannen.',
    )
  })
})
