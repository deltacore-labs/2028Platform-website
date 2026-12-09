import { apiClient, ApiError } from '../lib/api'
import type { Contact, ContactCategory, UserRole } from '../types'

/**
 * Backend-Vertrag der Kontaktverwaltung (Stand: Backend noch ohne eigenes Kontaktmodell).
 * Alle Annahmen über das Backend stehen ausschließlich in dieser Datei:
 *
 *   GET    /v1/contacts       -> Contact[]            (Miniteam: nur eigenes Bistum, Admin: alle)
 *   POST   /v1/contacts       -> Contact              (Body: ContactInput)
 *   PUT    /v1/contacts/:id   -> Contact              (Body: ContactInput)
 *   DELETE /v1/contacts/:id   -> 204/200
 *
 * Schreibzugriff: miniteam (eigenes Bistum) und admin. Kontakte referenzieren kein Benutzerkonto.
 * Die Rollen-Sichtbarkeit (`visibleToRoles`) wird vom Backend für Lese-Endpunkte der App
 * (z. B. GET /v1/emergency/contacts bzw. ein künftiger App-Endpunkt) durchgesetzt.
 */

export type ContactInput = Omit<Contact, 'id'>

const UNAVAILABLE_MESSAGE = 'Backend-Endpunkt noch nicht verfügbar: /v1/contacts wird vom Server noch nicht bereitgestellt.'

/** Markiert Fehler, die bedeuten, dass der Kontakte-Endpunkt im Backend (noch) fehlt. */
export class ContactsUnavailableError extends ApiError {
  constructor(status?: number) {
    super(UNAVAILABLE_MESSAGE, status)
    this.name = 'ContactsUnavailableError'
  }
}

const statusOf = (error: unknown) => (error as { status?: number; response?: { status?: number } } | null)?.status
  ?? (error as { response?: { status?: number } } | null)?.response?.status

/**
 * 501 bedeutet immer „nicht implementiert". 404 gilt nur für Sammel-Operationen
 * (Liste/Anlegen) als fehlender Endpunkt; bei einzelnen Kontakten heißt es „nicht gefunden".
 */
async function guarded<T>(request: Promise<T>, opts: { itemRequest?: boolean } = {}): Promise<T> {
  try {
    return await request
  } catch (error) {
    const status = statusOf(error)
    if (status === 501 || (status === 404 && !opts.itemRequest)) throw new ContactsUnavailableError(status)
    if (status === 404 && opts.itemRequest) throw new ApiError('Kontakt ist nicht mehr vorhanden.', 404)
    throw error
  }
}

export const isContactsBackendUnavailable = (error: unknown): boolean => error instanceof ContactsUnavailableError

export const contactErrorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Unbekannter Fehler'

type RawContact = Partial<Contact> & { id: string; name: string; category: ContactCategory }

const normalize = (raw: RawContact): Contact => ({
  id: raw.id,
  name: raw.name,
  category: raw.category,
  email: raw.email ?? null,
  phone: raw.phone ?? null,
  note: raw.note ?? null,
  groupId: raw.groupId ?? null,
  dioceseId: raw.dioceseId ?? null,
  visibleToRoles: (raw.visibleToRoles ?? []) as UserRole[],
})

export const fetchContacts = async (): Promise<Contact[]> => {
  const { data } = await guarded(apiClient.get<RawContact[] | { contacts: RawContact[] | null }>('/v1/contacts'))
  const list = Array.isArray(data) ? data : data?.contacts ?? []
  return list.map(normalize).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export const createContact = (input: ContactInput) =>
  guarded(apiClient.post<Contact>('/v1/contacts', input)).then(r => r.data)

export const updateContact = (id: string, input: ContactInput) =>
  guarded(apiClient.put<Contact>(`/v1/contacts/${id}`, input), { itemRequest: true }).then(r => r.data)

export const deleteContact = (id: string) =>
  guarded(apiClient.delete(`/v1/contacts/${id}`), { itemRequest: true }).then(() => undefined)
