import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  contactErrorMessage,
  createContact,
  deleteContact,
  fetchContacts,
  isContactsBackendUnavailable,
  updateContact,
  type ContactInput,
  type ContactUpdateInput,
} from '../api/contacts'
import { fetchDioceses } from '../api/dioceses'
import { fetchGroups } from '../api/groups'
import { useAuth } from '../context/AuthContext'
import { fetchTags } from '../api/tags'
import type { Contact } from '../types'

const MAX_TAGS = 20
const MAX_SORT_ORDER = 9999

type FormState = {
  name: string
  email: string
  phone: string
  /** Funktion (Freitext), im Backend-Modell das Feld `role`. */
  role: string
  groupId: string
  dioceseId: string
  pinned: boolean
  hidden: boolean
  /** Als Text geführt, damit das Feld leer bleiben kann; wird beim Speichern geprüft und umgewandelt. */
  sortOrder: string
  tagIds: string[]
}

const emptyForm = (dioceseId = ''): FormState => ({
  name: '', email: '', phone: '', role: '', groupId: '', dioceseId,
  pinned: false, hidden: false, sortOrder: '0', tagIds: [],
})

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[+\d\s\-()/]{3,30}$/
const SORT_ORDER_PATTERN = /^\d{1,4}$/

function validateContactForm(form: FormState): string | null {
  if (form.name.trim().length < 2) return 'Bitte einen Namen mit mindestens 2 Zeichen angeben.'
  const email = form.email.trim()
  const phone = form.phone.trim()
  if (!email && !phone) return 'Bitte mindestens E-Mail oder Telefonnummer angeben.'
  if (email && !EMAIL_PATTERN.test(email)) return 'Die E-Mail-Adresse ist ungültig.'
  if (phone && (!PHONE_PATTERN.test(phone) || phone.replace(/\D/g, '').length < 3)) {
    return 'Die Telefonnummer ist ungültig (mind. 3 Ziffern, erlaubt: + - ( ) / Leerzeichen).'
  }
  if (!SORT_ORDER_PATTERN.test(form.sortOrder.trim())) {
    return `Die Reihenfolge muss eine ganze Zahl von 0 bis ${MAX_SORT_ORDER} sein.`
  }
  if (form.tagIds.length > MAX_TAGS) return `Höchstens ${MAX_TAGS} Tags je Kontakt.`
  return null
}

function toInput(form: FormState): ContactInput {
  return {
    name: form.name.trim(),
    email: form.email.trim() || null,
    phone: form.phone.trim() || null,
    role: form.role.trim() || null,
    groupId: form.groupId || null,
    dioceseId: form.dioceseId || null,
    pinned: form.pinned,
    hidden: form.hidden,
    sortOrder: Number(form.sortOrder.trim()),
    tagIds: form.tagIds,
  }
}

const sameTagSet = (a: string[], b: string[]) => a.length === b.length && a.every(id => b.includes(id))

/** Unveränderte Tags werden nicht erneut gesendet: das Backend behält sie, und nicht auswählbare Tags blockieren das Speichern nicht. */
function toUpdateInput(form: FormState, originalTagIds: string[]): ContactUpdateInput {
  const { tagIds, ...rest } = toInput(form)
  return sameTagSet(tagIds, originalTagIds) ? rest : { ...rest, tagIds }
}

function fromContact(contact: Contact): FormState {
  return {
    name: contact.name,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    role: contact.role ?? '',
    groupId: contact.groupId ?? '',
    dioceseId: contact.dioceseId ?? '',
    pinned: contact.pinned,
    hidden: contact.hidden,
    sortOrder: String(contact.sortOrder),
    tagIds: contact.tagIds,
  }
}

const fieldClass = 'w-full bg-surface text-ink rounded-lg px-4 py-3 border border-hairline-strong text-[15px] focus:outline-none focus:border-primary transition-colors placeholder:text-muted-soft'
const labelClass = 'block text-[12px] font-medium text-muted mb-1'

export function ContactsPage() {
  const queryClient = useQueryClient()
  const { appUser } = useAuth()
  const isAdmin = appUser?.role === 'admin'
  // Miniteam verwaltet nur Kontakte des eigenen Bistums (im Backend erzwungen).
  const ownDiocese = isAdmin ? '' : appUser?.dioceseId ?? ''

  const formRef = useRef<HTMLDivElement>(null)
  const [form, setForm] = useState<FormState>(emptyForm(ownDiocese))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [originalTagIds, setOriginalTagIds] = useState<string[]>([])
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const contactsQuery = useQuery({ queryKey: ['contacts'], queryFn: fetchContacts })
  const { data: groups = [] } = useQuery({ queryKey: ['groups'], queryFn: fetchGroups })
  const { data: dioceses = [] } = useQuery({ queryKey: ['dioceses'], queryFn: fetchDioceses })
  const { data: allTags = [] } = useQuery({ queryKey: ['tags'], queryFn: fetchTags })
  const contacts = contactsQuery.data ?? []
  const unavailable = isContactsBackendUnavailable(contactsQuery.error)

  const resetForm = () => { setForm(emptyForm(ownDiocese)); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: () => editingId ? updateContact(editingId, toUpdateInput(form, originalTagIds)) : createContact(toInput(form)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] })
      resetForm()
    },
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteContact(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] })
      setConfirmDeleteId(null)
    },
  })

  const validationError = validateContactForm(form)
  const groupName = (id: string | null) => groups.find(g => g.id === id)?.name
  const tagName = (id: string) => allTags.find(t => t.id === id)?.name
  const dioceseName = (id: string | null) => dioceses.find(d => d.id === id)?.name

  const query = search.trim().toLowerCase()
  const filtered = contacts.filter(contact =>
    !query || [contact.name, contact.email, contact.phone, contact.role, groupName(contact.groupId)]
      .some(value => value?.toLowerCase().includes(query)),
  )

  function startEdit(contact: Contact) {
    setEditingId(contact.id)
    setOriginalTagIds(contact.tagIds)
    setForm(fromContact(contact))
    setConfirmDeleteId(null)
    saveMutation.reset()
    formRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  function toggleTag(tagId: string) {
    setForm(current => ({
      ...current,
      tagIds: current.tagIds.includes(tagId) ? current.tagIds.filter(id => id !== tagId) : [...current.tagIds, tagId],
    }))
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <div className="mb-8">
        <h2 className="font-display text-[32px] text-ink" style={{ fontWeight: 500 }}>
          Kontakte
        </h2>
        <p className="text-muted text-[13px] mt-0.5 tracking-[0.16px]">
          Eigene Kontaktliste, unabhängig von den Benutzerkonten · {contacts.length} eingetragen
        </p>
      </div>

      {unavailable && (
        <div role="alert" className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-[14px] text-amber-900">
          <p className="font-medium">Backend-Endpunkt noch nicht verfügbar</p>
          <p className="mt-1 text-[13px]">
            Die Kontaktverwaltung benötigt den Server-Endpunkt <span className="font-mono">/v1/contacts</span>, der noch nicht bereitgestellt wird. Sobald er verfügbar ist, funktioniert diese Seite ohne Änderung.
          </p>
        </div>
      )}

      <div ref={formRef} className="bg-surface border border-hairline rounded-xl p-6 mb-6 ">
        <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-4">
          {editingId ? 'Kontakt bearbeiten' : 'Neuer Kontakt'}
        </p>

        {saveMutation.error && (
          <div role="alert" className="bg-red-50 border border-red-100 rounded-lg p-3 mb-3 text-[#dc2626] text-[13px]">
            {contactErrorMessage(saveMutation.error)}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="contact-name" className={labelClass}>Name</label>
            <input id="contact-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="contact-role" className={labelClass}>Funktion (Freitext)</label>
            <input id="contact-role" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} placeholder="z. B. Gruppenleitung oder 8–20 Uhr erreichbar" className={fieldClass} />
          </div>
          <div>
            <label htmlFor="contact-email" className={labelClass}>E-Mail</label>
            <input id="contact-email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="contact-phone" className={labelClass}>Telefon</label>
            <input id="contact-phone" type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="contact-group" className={labelClass}>Gruppe</label>
            <select id="contact-group" value={form.groupId} onChange={e => setForm({ ...form, groupId: e.target.value })} className={fieldClass}>
              <option value="">Keine Gruppe</option>
              {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="contact-diocese" className={labelClass}>Bistum</label>
            <select
              id="contact-diocese"
              value={form.dioceseId}
              onChange={e => setForm({ ...form, dioceseId: e.target.value })}
              // Das Backend übernimmt das Bistum beim Bearbeiten nicht (PUT ignoriert dioceseId).
              disabled={!isAdmin || editingId !== null}
              aria-describedby={editingId ? 'contact-diocese-hint' : undefined}
              className={`${fieldClass} disabled:opacity-60`}
            >
              <option value="">{isAdmin ? 'Bistumsübergreifend' : 'Eigenes Bistum'}</option>
              {dioceses.map(diocese => <option key={diocese.id} value={diocese.id}>{diocese.name}</option>)}
            </select>
            {editingId && (
              <p id="contact-diocese-hint" className="mt-1 text-[12px] text-muted">
                Bistum kann nach dem Anlegen nicht geändert werden.
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="contact-sort-order" className={labelClass}>Reihenfolge</label>
            <input
              id="contact-sort-order"
              type="number"
              min={0}
              max={MAX_SORT_ORDER}
              step={1}
              value={form.sortOrder}
              onChange={e => setForm({ ...form, sortOrder: e.target.value })}
              className={fieldClass}
            />
            <p className="mt-1 text-[12px] text-muted">Kleinere Zahlen stehen weiter oben.</p>
          </div>
        </div>

        {/* Angeheftete Kontakte sehen alle; Tags werden dann ignoriert. Die gespeicherten
            tagIds bleiben unverändert (die Auswahl ist nur gesperrt). */}
        <fieldset className="mt-4 disabled:opacity-60" disabled={form.pinned}>
          <legend className={labelClass}>Tags</legend>
          {form.pinned && (
            <p className="mb-2 text-[12px] text-muted">Angeheftet = für alle sichtbar, Tags werden ignoriert.</p>
          )}
          {allTags.length === 0 ? (
            <p className="text-[13px] text-muted">Noch keine Tags vorhanden.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {allTags.map(tag => {
                const selected = form.tagIds.includes(tag.id)
                return (
                  <button
                    key={tag.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTag(tag.id)}
                    className={`rounded-full text-[14px] px-3 py-1 border transition-colors ${
                      selected
                        ? 'bg-ink text-canvas border-ink'
                        : 'border-hairline-strong text-muted hover:border-ink hover:text-ink'
                    }`}
                  >
                    {tag.name}
                  </button>
                )
              })}
            </div>
          )}
        </fieldset>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
          {isAdmin && (
            <label className="flex items-center gap-2 text-[14px] text-ink">
              <input type="checkbox" checked={form.pinned} onChange={e => setForm({ ...form, pinned: e.target.checked })} />
              Angeheftet (für alle sichtbar)
            </label>
          )}
          <label className="flex items-center gap-2 text-[14px] text-ink">
            <input type="checkbox" checked={form.hidden} onChange={e => setForm({ ...form, hidden: e.target.checked })} />
            Ausgeblendet
          </label>
        </div>

        {validationError && (form.name || form.email || form.phone) && (
          <p className="mt-4 text-[13px] text-muted">{validationError}</p>
        )}

        <div className="flex gap-2 mt-4">
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={validationError !== null || saveMutation.isPending || unavailable}
            className="bg-primary hover:bg-primary-deep disabled:opacity-40 text-white text-[15px] font-medium px-5 py-2.5 rounded-pill transition-colors"
          >
            {saveMutation.isPending ? 'Speichern…' : editingId ? 'Speichern' : 'Kontakt anlegen'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-[14px] text-muted hover:text-ink px-4 py-2">
              Abbrechen
            </button>
          )}
        </div>
      </div>

      {contacts.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <input
            type="search"
            aria-label="Kontakte suchen"
            placeholder="Suchen…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 bg-surface text-ink rounded-lg px-4 py-2.5 border border-hairline-strong text-[14px] focus:outline-none focus:border-primary transition-colors placeholder:text-muted-soft"
          />
        </div>
      )}

      {contactsQuery.isLoading && <p className="text-muted text-[15px]">Lade…</p>}
      {contactsQuery.error && !unavailable && (
        <div role="alert" className="bg-red-50 border border-red-100 rounded-lg p-3 mb-3 text-[#dc2626] text-[13px]">
          {contactErrorMessage(contactsQuery.error)}
        </div>
      )}
      {deleteMutation.error && (
        <div role="alert" className="bg-red-50 border border-red-100 rounded-lg p-3 mb-3 text-[#dc2626] text-[13px]">
          {contactErrorMessage(deleteMutation.error)}
        </div>
      )}

      {!contactsQuery.isLoading && !contactsQuery.error && (
        <div className="bg-surface border border-hairline rounded-xl overflow-hidden">
          {filtered.length === 0 ? (
            <p className="px-5 py-4 text-muted text-[15px]">
              {contacts.length > 0 ? 'Keine Treffer.' : 'Noch keine Kontakte angelegt.'}
            </p>
          ) : (
            <ul className="divide-y divide-hairline">
              {filtered.map(contact => (
                <li key={contact.id} className="px-5 py-3.5">
                  {confirmDeleteId === contact.id ? (
                    <div className="flex items-center gap-3">
                      <p className="text-ink text-[14px] flex-1">
                        <span className="font-medium">{contact.name}</span> wirklich löschen?
                      </p>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(contact.id)}
                        disabled={deleteMutation.isPending}
                        className="text-[13px] bg-red-50 hover:bg-red-100 disabled:opacity-50 text-[#dc2626] border border-red-200 px-3 py-1.5 rounded-pill font-medium shrink-0"
                      >
                        {deleteMutation.isPending ? '…' : 'Endgültig löschen'}
                      </button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="text-[13px] text-muted hover:text-ink px-2 py-1.5 shrink-0">
                        Abbrechen
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-ink text-[15px] font-medium">{contact.name}</span>
                          {contact.pinned && <span className="text-[12px] text-primary bg-canvas px-2 py-0.5 rounded-pill">Angeheftet</span>}
                          {contact.hidden && <span className="text-[12px] text-muted bg-canvas px-2 py-0.5 rounded-pill">Ausgeblendet</span>}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px]">
                          {contact.email && <a href={`mailto:${contact.email}`} className="text-body hover:text-ink underline-offset-2 hover:underline">{contact.email}</a>}
                          {contact.phone && <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className="text-body hover:text-ink underline-offset-2 hover:underline">{contact.phone}</a>}
                        </div>
                        {contact.tagIds.some(tagName) && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {contact.tagIds.map(id => tagName(id) && (
                              <span key={id} className="rounded-full text-[12px] px-2.5 py-0.5 border border-hairline-strong text-muted">{tagName(id)}</span>
                            ))}
                          </div>
                        )}
                        <p className="mt-1 text-[12px] text-muted">
                          {[
                            groupName(contact.groupId) && `Gruppe: ${groupName(contact.groupId)}`,
                            dioceseName(contact.dioceseId) ?? (contact.dioceseId ? undefined : 'Bistumsübergreifend'),
                            contact.role,
                          ].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(contact)}
                          aria-label={`${contact.name} bearbeiten`}
                          className="text-[13px] text-muted hover:text-ink px-2.5 py-1 rounded-lg hover:bg-canvas"
                        >
                          Bearbeiten
                        </button>
                        <button
                          type="button"
                          onClick={() => { setConfirmDeleteId(contact.id); deleteMutation.reset(); if (editingId === contact.id) resetForm() }}
                          aria-label={`${contact.name} löschen`}
                          className="text-[13px] text-muted hover:text-[#dc2626] px-2.5 py-1 rounded-lg hover:bg-red-50"
                        >
                          Löschen
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
