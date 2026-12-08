import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const post = vi.fn()
vi.mock('../lib/api', () => ({ apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }))

import { createAnnouncement, fetchAnnouncements } from './announcements'

const ann = (id: string, createdAt: number) => ({ id, createdAt })

describe('fetchAnnouncements', () => {
  beforeEach(() => {
    get.mockReset()
    post.mockReset()
  })

  it('sortiert neueste zuerst', async () => {
    get.mockResolvedValue({ data: { announcements: [ann('a', 100), ann('c', 300), ann('b', 200)] } })
    const result = await fetchAnnouncements()
    expect(result.map(a => a.id)).toEqual(['c', 'b', 'a'])
  })

  it('verändert die Server-Antwort nicht (Kopie)', async () => {
    const original = [ann('a', 1), ann('b', 2)]
    get.mockResolvedValue({ data: { announcements: original } })
    await fetchAnnouncements()
    expect(original.map(a => a.id)).toEqual(['a', 'b'])
  })

  it('liefert [] wenn announcements fehlt oder null ist', async () => {
    get.mockResolvedValue({ data: {} })
    expect(await fetchAnnouncements()).toEqual([])
    get.mockResolvedValue({ data: { announcements: null } })
    expect(await fetchAnnouncements()).toEqual([])
  })

  it('baut die Query-Parameter korrekt', async () => {
    get.mockResolvedValue({ data: { announcements: [] } })
    await fetchAnnouncements()
    expect(get).toHaveBeenLastCalledWith('/v1/announcements')
    await fetchAnnouncements(true)
    expect(get).toHaveBeenLastCalledWith('/v1/announcements?include_archived=true')
    await fetchAnnouncements(false, true)
    expect(get).toHaveBeenLastCalledWith('/v1/announcements?include_managed=true')
    await fetchAnnouncements(true, true)
    expect(get).toHaveBeenLastCalledWith('/v1/announcements?include_archived=true&include_managed=true')
  })

  it('reicht Fehler des API-Clients weiter', async () => {
    get.mockRejectedValue(new Error('Forbidden'))
    await expect(fetchAnnouncements()).rejects.toThrow('Forbidden')
  })
})

describe('createAnnouncement', () => {
  beforeEach(() => post.mockReset())

  it('sendet snake_case und lässt optionale Felder weg, wenn nicht gesetzt', async () => {
    post.mockResolvedValue({ data: { id: 'x' } })
    await createAnnouncement({ text: 'Hallo', priority: 'info', targetGroupIds: ['g1'], targetRoles: ['leader'] })
    expect(post).toHaveBeenCalledWith('/v1/announcements', {
      text: 'Hallo',
      priority: 'info',
      target_group_ids: ['g1'],
      target_roles: ['leader'],
    })
  })

  it('sendet optionale Felder, auch wenn sie false oder leer sind', async () => {
    post.mockResolvedValue({ data: {} })
    await createAnnouncement({
      text: 't', priority: 'critical', targetGroupIds: [], targetRoles: [],
      targetTagIds: [], requiresAcknowledgment: false, acknowledgmentTargetRoles: ['participant'],
    })
    expect(post.mock.calls[0][1]).toMatchObject({
      target_tag_ids: [],
      requires_acknowledgment: false,
      acknowledgment_target_roles: ['participant'],
    })
  })
})
