import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
vi.mock('../lib/api', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  apiClient: { get: (...a: unknown[]) => get(...a) },
}))

import { fetchAllUsers } from './users'

const baseUser = {
  uid: 'u1',
  name: 'Gast',
  role: 'participant',
  group_id: 'g1',
  phone: null,
  diocese_id: 'd1',
  matrix_user_id: null,
  matrix_username: null,
  has_account: false,
  is_anonymous: true,
  blocked: 0,
  show_in_contacts: false,
  last_seen_at: null,
}

describe('fetchAllUsers', () => {
  beforeEach(() => get.mockReset())

  it('übernimmt die Tags (z. B. Gruppen-Tag eines Gastes) aus der Antwort', async () => {
    const tags = [{ id: 'grp-g1', name: 'Gruppe 1', groupId: 'g1', dioceseId: 'd1' }]
    get.mockResolvedValue({ data: [{ ...baseUser, tags }] })
    const [user] = await fetchAllUsers()
    expect(user.tags).toEqual(tags)
  })

  it('liefert eine leere Liste, wenn das Backend keine Tags sendet', async () => {
    get.mockResolvedValue({ data: [baseUser] })
    const [user] = await fetchAllUsers()
    expect(user.tags).toEqual([])
  })
})
