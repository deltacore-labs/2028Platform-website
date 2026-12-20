import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const post = vi.fn()
vi.mock('../lib/api', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
  },
}))

import { createGroupParentCodeIfMissing, fetchGroupParentCode, rotateGroupParentCode } from './groups'

beforeEach(() => {
  get.mockReset()
  post.mockReset()
})

describe('Elterncode API', () => {
  it('lädt den Code', async () => {
    get.mockResolvedValue({ data: { parent_code: '12345678' } })
    await expect(fetchGroupParentCode('g1')).resolves.toBe('12345678')
    expect(get).toHaveBeenCalledWith('/v1/groups/g1/parent-code')
  })

  it('liefert null, wenn noch kein Code existiert', async () => {
    get.mockResolvedValue({ data: { parent_code: null } })
    await expect(fetchGroupParentCode('g1')).resolves.toBeNull()
  })

  it('weist ungültige Codes vom Server ab', async () => {
    get.mockResolvedValue({ data: { parent_code: '123456' } })
    await expect(fetchGroupParentCode('g1')).rejects.toThrow('Ungültiger Elterncode vom Server.')
  })

  it('erneuert ohne Parameter', async () => {
    post.mockResolvedValue({ data: { parent_code: '87654321' } })
    await expect(rotateGroupParentCode('g1')).resolves.toBe('87654321')
    expect(post).toHaveBeenCalledWith('/v1/groups/g1/parent-code')
  })

  it('erzeugt nur falls fehlend mit ifMissing=1', async () => {
    post.mockResolvedValue({ data: { parent_code: '11223344' } })
    await expect(createGroupParentCodeIfMissing('g1')).resolves.toBe('11223344')
    expect(post).toHaveBeenCalledWith('/v1/groups/g1/parent-code', null, { params: { ifMissing: 1 } })
  })

  it('lehnt ungültige Antwort beim Erneuern ab', async () => {
    post.mockResolvedValue({ data: { parent_code: null } })
    await expect(rotateGroupParentCode('g1')).rejects.toThrow('Ungültiger Elterncode vom Server.')
  })
})
