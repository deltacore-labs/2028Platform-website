import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('../lib/api', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
    put: (...a: unknown[]) => put(...a),
    delete: (...a: unknown[]) => del(...a),
  },
}))

import {
  contactErrorMessage,
  createContact,
  deleteContact,
  fetchContacts,
  isContactsBackendUnavailable,
  updateContact,
  type ContactInput,
} from './contacts'

const input: ContactInput = {
  name: 'Maria Muster',
  category: 'group_leader',
  email: 'maria@example.org',
  phone: '+49 170 1234567',
  note: null,
  groupId: 'g1',
  dioceseId: null,
  visibleToRoles: ['leader', 'miniteam', 'admin'],
}

describe('contacts API', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); put.mockReset(); del.mockReset() })

  it('lädt Kontakte von /v1/contacts, sortiert nach Name und füllt fehlende Felder', async () => {
    get.mockResolvedValue({ data: [{ id: 'b', name: 'Zoe', category: 'sink' }, { id: 'a', name: 'Anna', category: 'other', visibleToRoles: ['leader'] }] })
    const result = await fetchContacts()
    expect(get).toHaveBeenCalledWith('/v1/contacts')
    expect(result.map(c => c.name)).toEqual(['Anna', 'Zoe'])
    expect(result[1]).toMatchObject({ email: null, phone: null, note: null, groupId: null, dioceseId: null, visibleToRoles: [] })
  })

  it('akzeptiert auch { contacts: [...] } als Antwort', async () => {
    get.mockResolvedValue({ data: { contacts: [{ id: 'a', name: 'Anna', category: 'other' }] } })
    expect(await fetchContacts()).toHaveLength(1)
  })

  it('legt an, aktualisiert und löscht über /v1/contacts', async () => {
    post.mockResolvedValue({ data: { id: 'n', ...input } })
    put.mockResolvedValue({ data: { id: 'n', ...input } })
    del.mockResolvedValue({ data: null })
    await createContact(input)
    expect(post).toHaveBeenCalledWith('/v1/contacts', input)
    await updateContact('n', input)
    expect(put).toHaveBeenCalledWith('/v1/contacts/n', input)
    await deleteContact('n')
    expect(del).toHaveBeenCalledWith('/v1/contacts/n')
  })

  it.each([404, 501])('meldet Status %s beim Laden als „Backend-Endpunkt noch nicht verfügbar"', async status => {
    get.mockRejectedValue(new ApiError('Not found', status))
    const error = await fetchContacts().catch(e => e)
    expect(isContactsBackendUnavailable(error)).toBe(true)
    expect(contactErrorMessage(error)).toMatch(/Backend-Endpunkt noch nicht verfügbar/)
  })

  it('meldet 404 beim Anlegen als nicht verfügbar, 404 beim Bearbeiten/Löschen aber als nicht gefunden', async () => {
    post.mockRejectedValue(new ApiError('Not found', 404))
    expect(isContactsBackendUnavailable(await createContact(input).catch(e => e))).toBe(true)
    put.mockRejectedValue(new ApiError('Not found', 404))
    const updateError = await updateContact('x', input).catch(e => e)
    expect(isContactsBackendUnavailable(updateError)).toBe(false)
    expect(contactErrorMessage(updateError)).toMatch(/nicht mehr vorhanden/)
    del.mockRejectedValue(new ApiError('Not found', 501))
    expect(isContactsBackendUnavailable(await deleteContact('x').catch(e => e))).toBe(true)
  })

  it('reicht sonstige Fehler unverändert weiter', async () => {
    get.mockRejectedValue(new ApiError('Forbidden', 403))
    const error = await fetchContacts().catch(e => e)
    expect(isContactsBackendUnavailable(error)).toBe(false)
    expect(contactErrorMessage(error)).toBe('Forbidden')
  })
})
