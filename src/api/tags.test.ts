import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppUser, Tag } from '../types'

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('../lib/api', () => ({
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
    put: (...a: unknown[]) => put(...a),
    delete: (...a: unknown[]) => del(...a),
  },
}))

import { bulkUpdateUserTags, describeTagError, renameTag } from './tags'

const tag = (id: string, groupId: string | null = null): Tag => ({
  id, name: id, groupId, createdBy: '', createdAt: '',
})
const user = (uid: string, tags: Tag[]): AppUser => ({ uid, name: uid, tags } as AppUser)

beforeEach(() => {
  get.mockReset(); post.mockReset(); put.mockReset(); del.mockReset()
})

describe('renameTag', () => {
  it('ruft PUT /v1/tags/:id mit dem Namen auf und liefert den Tag', async () => {
    put.mockResolvedValue({ data: { tag: { id: 't1', name: 'Neu' } } })
    const result = await renameTag('t1', 'Neu')
    expect(put).toHaveBeenCalledWith('/v1/tags/t1', { name: 'Neu' })
    expect(result).toEqual({ id: 't1', name: 'Neu' })
  })

  it('reicht Fehler weiter', async () => {
    put.mockRejectedValue(new Error('x'))
    await expect(renameTag('t1', 'Neu')).rejects.toThrow('x')
  })
})

describe('bulkUpdateUserTags', () => {
  it('schreibt nur Personen, deren Tags sich ändern, und sendet nie Gruppen-Tags', async () => {
    put.mockResolvedValue({ data: { success: true } })
    const users = [
      user('u1', [tag('a'), tag('grp', 'g1')]),
      user('u2', [tag('b')]),
      user('u3', [tag('a')]),
    ]
    const result = await bulkUpdateUserTags(users, { add: ['a'], remove: [] })
    expect(result).toEqual({ updated: 1, unchanged: 2, failed: [] })
    expect(put).toHaveBeenCalledTimes(1)
    expect(put).toHaveBeenCalledWith('/v1/users/u2/tags', { tag_ids: ['b', 'a'] })
  })

  it('sammelt Fehler je Person, ohne abzubrechen', async () => {
    put.mockImplementation((url: string) =>
      url.includes('/u2/') ? Promise.reject(new Error('Forbidden')) : Promise.resolve({ data: {} }))
    const users = [user('u1', []), user('u2', []), user('u3', [])]
    const result = await bulkUpdateUserTags(users, { add: ['a'], remove: [] })
    expect(result.updated).toBe(2)
    expect(result.failed).toEqual([{ uid: 'u2', error: 'Forbidden' }])
  })
})

describe('describeTagError', () => {
  it('erklärt 404 beim Umbenennen verständlich', () => {
    const err = Object.assign(new Error('Not Found'), { status: 404 })
    expect(describeTagError(err, 'rename')).toMatch(/Umbenennen/)
    expect(describeTagError(err, 'rename')).toMatch(/nicht (mehr )?(vorhanden|unterstützt)|noch nicht/)
  })

  it('erklärt 403 verständlich', () => {
    const err = Object.assign(new Error('Forbidden'), { status: 403 })
    expect(describeTagError(err, 'delete')).toMatch(/Berechtigung/)
  })

  it('erklärt 409 beim Löschen (Gruppen-Tag)', () => {
    const err = Object.assign(new Error('Gruppen-Tags können nicht gelöscht werden'), { status: 409 })
    expect(describeTagError(err, 'delete')).toBe('Gruppen-Tags können nicht gelöscht werden')
  })

  it('fällt auf die Fehlermeldung zurück', () => {
    expect(describeTagError(new Error('Boom'), 'create')).toBe('Boom')
    expect(describeTagError('unbekannt', 'create')).toMatch(/Unbekannter Fehler/)
  })
})
