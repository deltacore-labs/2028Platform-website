import { describe, expect, it } from 'vitest'
import { formatInviteCode, INVITE_CODE_LENGTH, isInviteCode, normalizeInviteCode } from './inviteCode'

describe('inviteCode', () => {
  it('hat 8 Stellen', () => {
    expect(INVITE_CODE_LENGTH).toBe(8)
  })

  it('formatiert als 4+4', () => {
    expect(formatInviteCode('12345678')).toBe('1234 5678')
    expect(formatInviteCode('00000000')).toBe('0000 0000')
  })

  it('lässt ungültige Werte unverändert', () => {
    expect(formatInviteCode('1234567890')).toBe('1234567890')
    expect(formatInviteCode('1234')).toBe('1234')
    expect(formatInviteCode('abcd1234')).toBe('abcd1234')
  })

  it('normalisiert Leerzeichen und Bindestriche', () => {
    expect(normalizeInviteCode('1234 5678')).toBe('12345678')
    expect(normalizeInviteCode(' 1234-5678 ')).toBe('12345678')
    expect(normalizeInviteCode('12345678')).toBe('12345678')
  })

  it('lehnt falsche Länge und Nicht-Ziffern ab', () => {
    expect(normalizeInviteCode('1234567')).toBeNull()
    expect(normalizeInviteCode('123456789')).toBeNull()
    expect(normalizeInviteCode('12345 67890')).toBeNull()
    expect(normalizeInviteCode('1234 567a')).toBeNull()
    expect(normalizeInviteCode('')).toBeNull()
    expect(normalizeInviteCode(null)).toBeNull()
    expect(normalizeInviteCode(12345678)).toBeNull()
  })

  it('prüft beim Beitreten/Anzeigen kein Muster', () => {
    for (const code of ['11111111', '12345678', '87654321', '00000000']) {
      expect(isInviteCode(code)).toBe(true)
      expect(normalizeInviteCode(code)).toBe(code)
    }
  })
})
