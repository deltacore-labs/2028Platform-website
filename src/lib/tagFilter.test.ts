import { describe, expect, it } from 'vitest'
import type { AppUser, Tag } from '../types'
import { filterUsersByTags, isGroupTag, isRoleTag, isSystemTag } from './tagFilter'

const tag = (id: string): Tag => ({ id, name: id, createdBy: '', createdAt: '' })

const user = (uid: string, tags?: Tag[]): AppUser => ({
  uid,
  name: uid,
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
  ...(tags ? { tags } : {}),
})

describe('isGroupTag', () => {
  it('erkennt Gruppen-Tags anhand der groupId', () => {
    expect(isGroupTag({ groupId: 'g1' })).toBe(true)
    expect(isGroupTag({ groupId: null })).toBe(false)
    expect(isGroupTag({})).toBe(false)
  })
})

describe('isRoleTag / isSystemTag', () => {
  it('erkennt Rollen-Tags anhand der role', () => {
    expect(isRoleTag({ role: 'leader' })).toBe(true)
    expect(isRoleTag({ role: null })).toBe(false)
    expect(isRoleTag({})).toBe(false)
  })

  it('behandelt Gruppen- und Rollen-Tags als System-Tags, Handtags nicht', () => {
    expect(isSystemTag({ groupId: 'g1' })).toBe(true)
    expect(isSystemTag({ role: 'miniteam' })).toBe(true)
    expect(isSystemTag({ groupId: null, role: null })).toBe(false)
  })
})

describe('filterUsersByTags', () => {
  const u1 = user('u1', [tag('a')])
  const u2 = user('u2', [tag('b')])
  const u3 = user('u3', [tag('a'), tag('b')])
  const u4 = user('u4')
  const all = [u1, u2, u3, u4]

  it('gibt bei leerer Auswahl alle zurück', () => {
    expect(filterUsersByTags(all, [])).toEqual(all)
  })

  it('filtert nach einem Tag', () => {
    expect(filterUsersByTags(all, ['a'])).toEqual([u1, u3])
  })

  it('verknüpft mehrere Tags mit ODER', () => {
    expect(filterUsersByTags(all, ['a', 'b'])).toEqual([u1, u2, u3])
  })

  it('schließt Personen ohne tags bei nichtleerer Auswahl aus', () => {
    expect(filterUsersByTags([u4], ['a'])).toEqual([])
  })
})
