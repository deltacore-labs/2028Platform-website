import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const put = vi.fn()
vi.mock('../lib/api', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) },
}))

import { fetchAccommodation, saveAccommodation } from './accommodation'

const value = { name: 'Hotel', address: null, phone: null, lat: 41.9, lng: 12.5 }

beforeEach(() => {
  get.mockReset()
  put.mockReset()
})

describe('Unterkunft API', () => {
  it('lädt die Unterkunft', async () => {
    get.mockResolvedValue({ data: value })
    await expect(fetchAccommodation('g1')).resolves.toEqual(value)
    expect(get).toHaveBeenCalledWith('/v1/groups/g1/accommodation')
  })

  it('speichert die Unterkunft unverändert per PUT', async () => {
    put.mockResolvedValue({ data: value })
    await expect(saveAccommodation('g1', value)).resolves.toEqual(value)
    expect(put).toHaveBeenCalledWith('/v1/groups/g1/accommodation', value)
  })
})
