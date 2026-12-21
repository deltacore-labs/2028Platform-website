import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const del = vi.fn()
vi.mock('../lib/api', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    delete: (...a: unknown[]) => del(...a),
  },
}))

import { deleteGroupStatusPost, fetchGroupStatusPosts, fetchStatusImage } from './status'

beforeEach(() => {
  get.mockReset()
  del.mockReset()
})

describe('Status API', () => {
  it('lädt die heutigen Posts einer Gruppe', async () => {
    const posts = [{ id: 'p1', text: 'Wir sind da', createdAt: 1 }]
    get.mockResolvedValue({ data: { posts } })
    await expect(fetchGroupStatusPosts('g1')).resolves.toEqual(posts)
    expect(get).toHaveBeenCalledWith('/v1/groups/g1/status')
  })

  it('löscht einen Post', async () => {
    del.mockResolvedValue({ data: { success: true } })
    await deleteGroupStatusPost('g1', 'p1')
    expect(del).toHaveBeenCalledWith('/v1/groups/g1/status/p1')
  })

  it('lädt das Foto als Blob über den apiClient', async () => {
    const blob = new Blob(['x'], { type: 'image/jpeg' })
    get.mockResolvedValue({ data: blob })
    await expect(fetchStatusImage('g1', 'img1')).resolves.toBe(blob)
    expect(get).toHaveBeenCalledWith('/v1/groups/g1/status-images/img1', { responseType: 'blob' })
  })
})
