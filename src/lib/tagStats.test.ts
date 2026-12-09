import { describe, expect, it } from 'vitest'
import type { AppUser, Tag } from '../types'
import { computeBulkTagIds, countUsersPerTag, estimateRecipients, matchesUserSearch } from './tagStats'

const tag = (id: string, groupId: string | null = null): Tag => ({
  id,
  name: `Tag ${id}`,
  groupId,
  createdBy: '',
  createdAt: '',
})

const user = (uid: string, over: Partial<AppUser> = {}): AppUser => ({
  uid,
  name: `Person ${uid}`,
  role: 'participant',
  groupId: null,
  phone: null,
  dioceseId: null,
  matrixUserId: null,
  matrixUsername: null,
  hasAccount: true,
  isAnonymous: false,
  fcmToken: null,
  mustChangePassword: 0,
  blocked: 0,
  showInContacts: false,
  lastSeenAt: null,
  createdAt: '',
  updatedAt: '',
  ...over,
})

describe('countUsersPerTag', () => {
  it('zählt Personen je Tag', () => {
    const users = [
      user('u1', { tags: [tag('a'), tag('b')] }),
      user('u2', { tags: [tag('a')] }),
      user('u3'),
    ]
    const counts = countUsersPerTag(users)
    expect(counts.get('a')).toBe(2)
    expect(counts.get('b')).toBe(1)
    expect(counts.get('c')).toBeUndefined()
  })
})

describe('estimateRecipients', () => {
  const u1 = user('u1', { groupId: 'g1', tags: [tag('a')] })
  const u2 = user('u2', { groupId: 'g2', tags: [tag('b')], hasAccount: false })
  const u3 = user('u3', { groupId: 'g1', tags: [tag('a'), tag('b')] })
  const u4 = user('u4')
  const anon = user('anon', { isAnonymous: true, tags: [tag('a')] })
  const all = [u1, u2, u3, u4, anon]

  it('ohne Auswahl: alle Personen (ohne anonyme)', () => {
    expect(estimateRecipients(all, { tagIds: [], groupIds: [] })).toEqual({ total: 4, withAccount: 3 })
  })

  it('Tags: Personen mit mindestens einem der Tags, jede Person einmal', () => {
    expect(estimateRecipients(all, { tagIds: ['a', 'b'], groupIds: [] })).toEqual({ total: 3, withAccount: 2 })
    expect(estimateRecipients(all, { tagIds: ['a'], groupIds: [] }).total).toBe(2)
  })

  it('Gruppen und Tags werden vereinigt (wie im Backend)', () => {
    // g2 -> u2, Tag a -> u1, u3
    expect(estimateRecipients(all, { tagIds: ['a'], groupIds: ['g2'] }).total).toBe(3)
  })

  it('Tag ohne Personen ergibt 0', () => {
    expect(estimateRecipients(all, { tagIds: ['x'], groupIds: [] })).toEqual({ total: 0, withAccount: 0 })
  })
})

describe('computeBulkTagIds', () => {
  const u = user('u1', { tags: [tag('a'), tag('grp', 'g1'), tag('b')] })

  it('fügt Tags hinzu und behält vorhandene manuelle Tags', () => {
    expect(computeBulkTagIds(u, ['c'], [])?.sort()).toEqual(['a', 'b', 'c'])
  })

  it('entfernt Tags', () => {
    expect(computeBulkTagIds(u, [], ['a'])).toEqual(['b'])
  })

  it('schließt Gruppen-Tags aus dem Ergebnis aus', () => {
    expect(computeBulkTagIds(u, ['grp'], ['b'])).toEqual(['a'])
  })

  it('liefert null, wenn sich nichts ändert', () => {
    expect(computeBulkTagIds(u, ['a'], [])).toBeNull()
    expect(computeBulkTagIds(u, [], ['zzz'])).toBeNull()
    expect(computeBulkTagIds(user('u2'), [], ['a'])).toBeNull()
  })
})

describe('matchesUserSearch', () => {
  const u = user('u1', { name: 'Anna Beispiel', tags: [{ ...tag('bus16'), name: 'Bus 16' }] })

  it('findet nach Name und Tag-Name, ohne Groß-/Kleinschreibung', () => {
    expect(matchesUserSearch(u, 'anna')).toBe(true)
    expect(matchesUserSearch(u, 'BUS 1')).toBe(true)
    expect(matchesUserSearch(u, 'xyz')).toBe(false)
  })

  it('leere Suche trifft immer', () => {
    expect(matchesUserSearch(u, '')).toBe(true)
  })
})
