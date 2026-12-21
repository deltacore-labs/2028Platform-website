import { describe, expect, it } from 'vitest'
import {
  formatInviteCode,
  INVITE_CODE_LENGTH,
  inviteCodeShareText,
  inviteLink,
  isInviteCode,
  normalizeInviteCode,
} from './inviteCode'

describe('inviteCode', () => {
  it('hat 6 Stellen', () => {
    expect(INVITE_CODE_LENGTH).toBe(6)
  })

  it('formatiert als 3-3 mit Bindestrich, wie App und Link-Seite', () => {
    expect(formatInviteCode('123456')).toBe('123-456')
    expect(formatInviteCode('000000')).toBe('000-000')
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

  it('baut den Beitrittslink nur aus einem gültigen Code', () => {
    expect(inviteLink('123456')).toBe('https://rom2028-app.deltacorelabs.de/g/123456')
    expect(inviteLink('123456', 'https://links.example.test')).toBe('https://links.example.test/g/123456')
    expect(inviteLink('12345')).toBeNull()
    expect(inviteLink('123 456')).toBeNull()
  })

  it('baut den Teilen-Text mit Gruppenname, Code und Link', () => {
    expect(inviteCodeShareText('Gruppe Nord', '123456')).toBe(
      'Beitrittscode für Gruppe Nord: 123-456\n\n' +
        'Link zum Beitreten in der App (ohne App geht es zum Store):\n' +
        'https://rom2028-app.deltacorelabs.de/g/123456\n\n' +
        'Oder in der App beim ersten Start den Code im Feld für den Gruppen-Code eingeben oder den QR-Code scannen.',
    )
  })

  it('lässt den Link im Teilen-Text weg, wenn der Code ungültig ist', () => {
    expect(inviteCodeShareText('Gruppe Nord', '12345')).not.toContain('https://')
  })
})
