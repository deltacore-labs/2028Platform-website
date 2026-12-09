import { describe, expect, it } from 'vitest'
import { makeUser } from '../test/fixtures'
import { authMethodLabel, availableAuthMethods, getAuthMethod, matchesAuthMethod } from './authMethod'

describe('getAuthMethod', () => {
  it('leitet anonyme Geräte als Gruppencode ab', () => {
    expect(getAuthMethod(makeUser('participant', { isAnonymous: true, hasAccount: false }))).toBe('group_code')
  })

  it('priorisiert isAnonymous auch bei hasAccount=true', () => {
    expect(getAuthMethod(makeUser('participant', { isAnonymous: true, hasAccount: true }))).toBe('group_code')
  })

  it('leitet Nutzende mit Konto als E-Mail/Passwort-Konto ab', () => {
    expect(getAuthMethod(makeUser('leader'))).toBe('account')
  })

  it('erkennt Nutzende ohne Konto und ohne anonymes Gerät', () => {
    expect(getAuthMethod(makeUser('participant', { hasAccount: false, isAnonymous: false }))).toBe('none')
  })

  it('bevorzugt eine vom Backend gelieferte Methode', () => {
    expect(getAuthMethod(makeUser('leader', { authMethod: 'passkey' }))).toBe('passkey')
    expect(getAuthMethod(makeUser('leader', { authMethod: 'google' }))).toBe('google')
    expect(getAuthMethod(makeUser('leader', { authMethod: 'apple' }))).toBe('apple')
  })

  it('ignoriert unbekannte Backend-Werte und fällt auf die Ableitung zurück', () => {
    const user = makeUser('leader', { authMethod: 'carrier-pigeon' as never })
    expect(getAuthMethod(user)).toBe('account')
  })
})

describe('authMethodLabel', () => {
  it('liefert deutsche Beschriftungen', () => {
    expect(authMethodLabel('group_code')).toBe('Gruppencode (anonym)')
    expect(authMethodLabel('account')).toBe('Konto (E-Mail/Passwort)')
    expect(authMethodLabel('passkey')).toBe('Passkey')
    expect(authMethodLabel('google')).toBe('Google')
    expect(authMethodLabel('apple')).toBe('Apple')
    expect(authMethodLabel('none')).toBe('Kein Login')
  })
})

describe('matchesAuthMethod', () => {
  const anon = makeUser('participant', { isAnonymous: true, hasAccount: false })
  const account = makeUser('leader')

  it('lässt bei leerem Filter alle durch', () => {
    expect(matchesAuthMethod(anon, '')).toBe(true)
    expect(matchesAuthMethod(account, '')).toBe(true)
  })

  it('filtert nach Methode', () => {
    expect(matchesAuthMethod(anon, 'group_code')).toBe(true)
    expect(matchesAuthMethod(account, 'group_code')).toBe(false)
    expect(matchesAuthMethod(account, 'account')).toBe(true)
  })
})

describe('availableAuthMethods', () => {
  it('liefert nur vorkommende Methoden in fester Reihenfolge ohne Duplikate', () => {
    const users = [
      makeUser('participant', { uid: 'a', isAnonymous: true, hasAccount: false }),
      makeUser('leader', { uid: 'b' }),
      makeUser('leader', { uid: 'c' }),
      makeUser('leader', { uid: 'd', authMethod: 'passkey' }),
    ]
    expect(availableAuthMethods(users)).toEqual(['group_code', 'account', 'passkey'])
  })

  it('ist bei leerer Liste leer', () => {
    expect(availableAuthMethods([])).toEqual([])
  })
})
