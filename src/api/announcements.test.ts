import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const post = vi.fn()
vi.mock('../lib/api', () => ({ apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }))

import { createAnnouncement, fetchAnnouncements, fetchAnnouncementAcknowledgments } from './announcements'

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

  it('liest die echte Backend-Antwort (reines Array)', async () => {
    get.mockResolvedValue({ data: [ann('a', 100), ann('c', 300), ann('b', 200)] })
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

describe('createAnnouncement mit Zielgruppen für die Rückmeldung', () => {
  beforeEach(() => post.mockReset())

  it('sendet acknowledgment_target_group_ids, wenn gesetzt', async () => {
    post.mockResolvedValue({ data: {} })
    await createAnnouncement({
      text: 't', priority: 'important', targetGroupIds: [], targetRoles: [],
      requiresAcknowledgment: true, acknowledgmentTargetRoles: ['leader'], acknowledgmentTargetGroupIds: ['g1', 'g2'],
    })
    expect(post.mock.calls[0][1]).toMatchObject({
      requires_acknowledgment: true,
      acknowledgment_target_roles: ['leader'],
      acknowledgment_target_group_ids: ['g1', 'g2'],
    })
  })

  it('lässt acknowledgment_target_group_ids weg, wenn nicht gesetzt', async () => {
    post.mockResolvedValue({ data: {} })
    await createAnnouncement({ text: 't', priority: 'info', targetGroupIds: [], targetRoles: [] })
    expect(post.mock.calls[0][1]).not.toHaveProperty('acknowledgment_target_group_ids')
  })
})

describe('fetchAnnouncementAcknowledgments', () => {
  beforeEach(() => get.mockReset())

  it('ruft den Rückmelde-Endpunkt der Ankündigung auf und mappt snake_case', async () => {
    get.mockResolvedValue({
      data: {
        recipients: [
          { uid: 'u1', name: 'Anna', role: 'leader', group_id: 'g1', group_name: 'Gruppe A', acknowledged_at: 1_700_000_000 },
          { uid: 'u2', name: 'Ben', role: 'leader', group_id: null, group_name: null, acknowledged_at: null },
        ],
      },
    })
    const result = await fetchAnnouncementAcknowledgments('a 1')
    expect(get).toHaveBeenCalledWith('/v1/announcements/a%201/acknowledgments')
    expect(result).toEqual([
      { uid: 'u1', name: 'Anna', role: 'leader', groupId: 'g1', groupName: 'Gruppe A', acknowledgedAt: 1_700_000_000 },
      { uid: 'u2', name: 'Ben', role: 'leader', groupId: null, groupName: null, acknowledgedAt: null },
    ])
  })

  it('liefert [] bei fehlender Liste', async () => {
    get.mockResolvedValue({ data: {} })
    expect(await fetchAnnouncementAcknowledgments('a')).toEqual([])
  })
})
