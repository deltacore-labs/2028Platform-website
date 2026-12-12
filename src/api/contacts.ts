import { apiClient, ApiError } from '../lib/api'
import type { Contact } from '../types'

/**
 * Backend-Vertrag der Kontaktverwaltung (Worker: routes/contacts.ts):
 *
 *   GET    /v1/contacts?includeHidden=1 -> { contacts: Contact[] }  (inkl. ausgeblendeter)
 *   POST   /v1/contacts                 -> 201 { contact }          (Body: ContactInput)
 *   PUT    /v1/contacts/:id             -> { success: true }        (Body: ContactInput)
 *   DELETE /v1/contacts/:id             -> { success: true }
 *
 * Schreibzugriff: miniteam (eigenes Bistum) und admin; `pinned` und `dioceseId` (POST) nur admin.
 * Kontakte referenzieren kein Benutzerkonto.
 */

export type ContactInput = Omit<Contact, 'id'>

/** Beim Ändern bleiben die Tags unverändert, wenn `tagIds` fehlt; `[]` entfernt sie. */
export type ContactUpdateInput = Omit<ContactInput, 'tagIds'> & { tagIds?: string[] }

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

type RawContact = Partial<Contact> & { id: string; name: string }

const normalize = (raw: RawContact): Contact => ({
  id: raw.id,
  name: raw.name,
  email: raw.email ?? null,
  phone: raw.phone ?? null,
  role: raw.role ?? null,
  groupId: raw.groupId ?? null,
  dioceseId: raw.dioceseId ?? null,
  pinned: !!raw.pinned,
  hidden: !!raw.hidden,
  sortOrder: raw.sortOrder ?? 0,
  tagIds: raw.tagIds ?? [],
})

/** Angeheftete zuerst, danach nach Reihenfolge und Name. */
const byDisplayOrder = (a: Contact, b: Contact) =>
  Number(b.pinned) - Number(a.pinned)
  || a.sortOrder - b.sortOrder
  || a.name.localeCompare(b.name, 'de')

export const fetchContacts = async (): Promise<Contact[]> => {
  const { data } = await guarded(apiClient.get<{ contacts: RawContact[] | null }>('/v1/contacts?includeHidden=1'))
  return (data?.contacts ?? []).map(normalize).sort(byDisplayOrder)
}

export const createContact = (input: ContactInput) =>
  guarded(apiClient.post<{ contact: RawContact }>('/v1/contacts', input)).then(r => normalize(r.data.contact))

/** PUT liefert nur `{ success: true }`; das Ergebnis ist die Eingabe samt id (ohne `tagIds`, wenn nicht gesendet). */
export const updateContact = (id: string, input: ContactUpdateInput): Promise<ContactUpdateInput & { id: string }> =>
  guarded(apiClient.put<{ success: boolean }>(`/v1/contacts/${id}`, input), { itemRequest: true }).then(() => ({ id, ...input }))

export const deleteContact = (id: string) =>
  guarded(apiClient.delete(`/v1/contacts/${id}`), { itemRequest: true }).then(() => undefined)
