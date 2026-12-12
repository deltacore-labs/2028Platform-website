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
  email: 'maria@example.org',
  phone: '+49 170 1234567',
  role: 'Gruppenleitung',
  groupId: 'g1',
  dioceseId: null,
  pinned: true,
  hidden: false,
  sortOrder: 3,
  tagIds: ['t1', 't2'],
}

describe('contacts API', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); put.mockReset(); del.mockReset() })

  it('lädt Kontakte von /v1/contacts?includeHidden=1, mappt Felder und sortiert angeheftete zuerst', async () => {
    get.mockResolvedValue({
      data: {
        contacts: [
          { id: 'b', name: 'Zoe', pinned: false, hidden: true, sortOrder: 0, tagIds: ['t1'] },
          { id: 'c', name: 'Bernd', pinned: true, hidden: false, sortOrder: 2, tagIds: [] },
          { id: 'a', name: 'Anna', pinned: false, hidden: false, sortOrder: 0 },
          { id: 'd', name: 'Carla', pinned: true, hidden: false, sortOrder: 1, role: 'Notfall', phone: '112', email: 'c@x.de', groupId: 'g', dioceseId: 'd1' },
        ],
      },
    })
    const result = await fetchContacts()
    expect(get).toHaveBeenCalledWith('/v1/contacts?includeHidden=1')
    expect(result.map(c => c.name)).toEqual(['Carla', 'Bernd', 'Anna', 'Zoe'])
    expect(result[0]).toEqual({
      id: 'd', name: 'Carla', email: 'c@x.de', phone: '112', role: 'Notfall', groupId: 'g', dioceseId: 'd1',
      pinned: true, hidden: false, sortOrder: 1, tagIds: [],
    })
    expect(result[2]).toEqual({
      id: 'a', name: 'Anna', email: null, phone: null, role: null, groupId: null, dioceseId: null,
      pinned: false, hidden: false, sortOrder: 0, tagIds: [],
    })
    expect(result[3]).toMatchObject({ hidden: true, tagIds: ['t1'] })
  })

  it('liefert eine leere Liste, wenn contacts fehlt', async () => {
    get.mockResolvedValue({ data: { contacts: null } })
    expect(await fetchContacts()).toEqual([])
  })

  it('legt an (liefert data.contact), aktualisiert (liefert Eingabe mit id) und löscht über /v1/contacts', async () => {
    post.mockResolvedValue({ data: { contact: { id: 'n', ...input } } })
    put.mockResolvedValue({ data: { success: true } })
    del.mockResolvedValue({ data: { success: true } })
    expect(await createContact(input)).toEqual({ id: 'n', ...input })
    expect(post).toHaveBeenCalledWith('/v1/contacts', input)
    expect(await updateContact('n', input)).toEqual({ id: 'n', ...input })
    expect(put).toHaveBeenCalledWith('/v1/contacts/n', input)
    expect(await deleteContact('n')).toBeUndefined()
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
