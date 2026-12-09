import { describe, expect, it } from 'vitest'
import { toInitials } from './initials'

describe('toInitials', () => {
  it('nimmt den ersten Buchstaben des Vornamens und die ersten zwei des Nachnamens', () => {
    expect(toInitials('Max Mustermann')).toBe('MMU')
    expect(toInitials('Anna Schmidt')).toBe('ASC')
  })

  it('nutzt bei mehreren Namensteilen immer den letzten als Nachnamen', () => {
    expect(toInitials('Anna Maria Schmidt')).toBe('ASC')
  })

  it('nimmt bei einem einzelnen Namen die ersten drei Buchstaben', () => {
    expect(toInitials('Franziskus')).toBe('FRA')
  })

  it('füllt kurze Nachnamen mit weiteren Buchstaben des Vornamens auf', () => {
    expect(toInitials('Hans Li')).toBe('HLI')
    expect(toInitials('Anna Y')).toBe('AYN')
  })

  it('füllt zu kurze Namen mit X auf', () => {
    expect(toInitials('Al')).toBe('ALX')
    expect(toInitials('A B')).toBe('ABX')
  })

  it('liefert immer genau drei Großbuchstaben', () => {
    for (const name of ['max mustermann', 'Jean-Luc Picard', 'Zoë Müller', 'O’Brien Pat']) {
      expect(toInitials(name)).toMatch(/^\p{Lu}{3}$/u)
    }
  })

  it('ist unabhängig von Groß-/Kleinschreibung und Leerzeichen', () => {
    expect(toInitials('  max   MUSTERMANN ')).toBe(toInitials('Max Mustermann'))
  })

  it('wandelt Umlaute und ß in Großbuchstaben ohne Akzent um', () => {
    expect(toInitials('Jörg Äpfel')).toBe('JAP')
    expect(toInitials('Ünal Öztürk')).toBe('UOZ')
    expect(toInitials('Max Groß')).toBe('MGR')
    expect(toInitials('Zoë Ñandú')).toBe('ZNA')
  })

  it('ignoriert Ziffern, Satzzeichen und Bindestriche als Namensbestandteile', () => {
    expect(toInitials('Jean-Luc Picard')).toBe('JPI')
    expect(toInitials('Max (Admin) Mustermann')).toBe('MMU')
  })

  it('gibt null zurück, wenn der Name keine Buchstaben enthält', () => {
    expect(toInitials('')).toBeNull()
    expect(toInitials('   ')).toBeNull()
    expect(toInitials('123 !!!')).toBeNull()
    expect(toInitials(null)).toBeNull()
    expect(toInitials(undefined)).toBeNull()
  })
})
