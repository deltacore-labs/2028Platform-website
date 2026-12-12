import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { makeUser } from '../test/fixtures'
import type { Contact, UserRole } from '../types'

const useAuth = vi.fn()
vi.mock('../context/AuthContext', () => ({ useAuth: () => useAuth() }))

const fetchContacts = vi.fn()
const createContact = vi.fn()
const updateContact = vi.fn()
const deleteContact = vi.fn()
vi.mock('../api/contacts', async importOriginal => ({
  ...(await importOriginal<typeof import('../api/contacts')>()),
  fetchContacts: () => fetchContacts(),
  createContact: (...a: unknown[]) => createContact(...a),
  updateContact: (...a: unknown[]) => updateContact(...a),
  deleteContact: (...a: unknown[]) => deleteContact(...a),
}))
const fetchTags = vi.fn()
vi.mock('../api/tags', () => ({ fetchTags: () => fetchTags() }))
vi.mock('../api/groups', () => ({ fetchGroups: vi.fn().mockResolvedValue([{ id: 'g1', name: 'Gruppe Eins' }]) }))
vi.mock('../api/dioceses', () => ({ fetchDioceses: vi.fn().mockResolvedValue([{ id: 'koeln', name: 'Köln', sortOrder: 1 }]) }))

import { ContactsPage } from './ContactsPage'
import { ContactsUnavailableError } from '../api/contacts'

const maria: Contact = {
  id: 'c1', name: 'Maria Muster', email: 'maria@example.org', phone: '+49 170 1234567',
  role: null, groupId: 'g1', dioceseId: 'koeln', pinned: false, hidden: false, sortOrder: 0, tagIds: [],
}
const tagList = [
  { id: 't1', name: 'Notfall', createdBy: 'u', createdAt: '' },
  { id: 't2', name: 'Anlaufstelle', createdBy: 'u', createdAt: '' },
]
const sammelstelle: Contact = {
  id: 'c2', name: 'Sammelstelle Petersplatz', email: null, phone: '+39 06 123456',
  role: '8–20 Uhr', groupId: null, dioceseId: null, pinned: false, hidden: false, sortOrder: 0, tagIds: [],
}

function renderPage(role: UserRole = 'admin', extra: Record<string, unknown> = {}) {
  useAuth.mockReturnValue({ firebaseUser: { uid: 'u' }, appUser: makeUser(role, extra) })
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ContactsPage />
    </QueryClientProvider>,
  )
}

describe('ContactsPage', () => {
  beforeEach(() => {
    for (const fn of [useAuth, fetchContacts, fetchTags, createContact, updateContact, deleteContact]) fn.mockReset()
    fetchContacts.mockResolvedValue([maria, sammelstelle])
    fetchTags.mockResolvedValue(tagList)
  })

  it('listet Kontakte mit E-Mail- und Telefon-Links und Funktion', async () => {
    renderPage()
    expect(await screen.findByText('Maria Muster')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'maria@example.org' })).toHaveAttribute('href', 'mailto:maria@example.org')
    expect(screen.getByRole('link', { name: '+49 170 1234567' })).toHaveAttribute('href', 'tel:+491701234567')
    expect(screen.getByText('Sammelstelle Petersplatz')).toBeInTheDocument()
    expect(screen.getByText(/8–20 Uhr/)).toBeInTheDocument()
  })

  it('hat keine Kategorie-Auswahl, keinen Kategorie-Filter und keine Rollen-Sichtbarkeit mehr', async () => {
    renderPage()
    await screen.findByText('Maria Muster')
    expect(screen.queryByLabelText('Kategorie')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Kategorie filtern')).not.toBeInTheDocument()
    expect(screen.queryByText('Sichtbar für')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Notiz/)).not.toBeInTheDocument()
  })

  it('filtert nach Suchbegriff', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Maria Muster')
    await user.type(screen.getByLabelText('Kontakte suchen'), 'maria')
    expect(screen.queryByText('Sammelstelle Petersplatz')).not.toBeInTheDocument()
    expect(screen.getByText('Maria Muster')).toBeInTheDocument()
  })

  it('zeigt im Formular Funktion, Tags, Ausgeblendet und Reihenfolge', async () => {
    renderPage()
    await screen.findByText('Maria Muster')
    expect(screen.getByLabelText('Funktion (Freitext)')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Tags' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Notfall' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Anlaufstelle' })).toBeInTheDocument()
    expect(screen.getByLabelText('Ausgeblendet')).not.toBeChecked()
    expect(screen.getByLabelText('Reihenfolge')).toHaveValue(0)
  })

  it('Angeheftet-Checkbox ist nur für Admin sichtbar', async () => {
    const { unmount } = renderPage('admin')
    await screen.findByText('Maria Muster')
    expect(screen.getByLabelText('Angeheftet (für alle sichtbar)')).toBeInTheDocument()
    unmount()
    renderPage('miniteam', { dioceseId: 'koeln' })
    await screen.findByText('Maria Muster')
    expect(screen.queryByLabelText('Angeheftet (für alle sichtbar)')).not.toBeInTheDocument()
  })

  it('Liste zeigt angeheftete Kontakte mit Kennzeichnung, Tag-Chips und Ausgeblendet-Badge', async () => {
    fetchContacts.mockResolvedValue([
      { ...sammelstelle, id: 'c3', name: 'Notruf', pinned: true, tagIds: ['t1', 'unbekannt'] },
      { ...maria, hidden: true, tagIds: ['t2'] },
      sammelstelle,
    ])
    renderPage()
    await screen.findByText('Notruf')
    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Notruf')
    expect(within(items[0]).getByText('Angeheftet')).toBeInTheDocument()
    expect(await within(items[0]).findByText('Notfall')).toBeInTheDocument()
    expect(within(items[0]).queryByText('Ausgeblendet')).not.toBeInTheDocument()
    expect(within(items[1]).getByText('Ausgeblendet')).toBeInTheDocument()
    expect(await within(items[1]).findByText('Anlaufstelle')).toBeInTheDocument()
    expect(within(items[2]).queryByText('Angeheftet')).not.toBeInTheDocument()
    expect(within(items[2]).queryByText('Ausgeblendet')).not.toBeInTheDocument()
  })

  it('Admin speichert pinned, hidden, sortOrder, tagIds und Funktion im Body', async () => {
    const user = userEvent.setup()
    createContact.mockResolvedValue({ ...maria, id: 'new' })
    renderPage('admin')
    await screen.findByText('Maria Muster')
    await user.type(screen.getByLabelText('Name'), 'Notruf Italien')
    await user.type(screen.getByLabelText('Telefon'), '112')
    await user.type(screen.getByLabelText('Funktion (Freitext)'), 'Rettungsdienst')
    await user.click(screen.getByLabelText('Ausgeblendet'))
    await user.clear(screen.getByLabelText('Reihenfolge'))
    await user.type(screen.getByLabelText('Reihenfolge'), '5')
    await user.click(await screen.findByRole('button', { name: 'Notfall' }))
    await user.click(screen.getByRole('button', { name: 'Anlaufstelle' }))
    await user.click(screen.getByRole('button', { name: 'Anlaufstelle' }))
    // Tags vor dem Anheften wählen: danach ist die Auswahl gesperrt, bleibt aber gespeichert.
    await user.click(screen.getByLabelText('Angeheftet (für alle sichtbar)'))
    await user.click(screen.getByRole('button', { name: 'Kontakt anlegen' }))
    await waitFor(() => expect(createContact).toHaveBeenCalledTimes(1))
    expect(createContact).toHaveBeenCalledWith({
      name: 'Notruf Italien',
      email: null,
      phone: '112',
      role: 'Rettungsdienst',
      groupId: null,
      dioceseId: null,
      pinned: true,
      hidden: true,
      sortOrder: 5,
      tagIds: ['t1'],
    })
  })

  it('legt einen Kontakt mit E-Mail, Telefon und Gruppe an', async () => {
    const user = userEvent.setup()
    createContact.mockResolvedValue({ ...maria, id: 'new' })
    renderPage()
    await screen.findByText('Maria Muster')
    const submit = screen.getByRole('button', { name: 'Kontakt anlegen' })
    expect(submit).toBeDisabled()

    await user.type(screen.getByLabelText('Name'), 'Paul Beispiel')
    await user.type(screen.getByLabelText('E-Mail'), 'paul@example.org')
    await user.type(screen.getByLabelText('Telefon'), '+49 171 5551234')
    await user.selectOptions(screen.getByLabelText('Gruppe'), 'g1')
    await user.click(submit)

    await waitFor(() => expect(createContact).toHaveBeenCalledTimes(1))
    expect(createContact).toHaveBeenCalledWith({
      name: 'Paul Beispiel',
      email: 'paul@example.org',
      phone: '+49 171 5551234',
      role: null,
      groupId: 'g1',
      dioceseId: null,
      pinned: false,
      hidden: false,
      sortOrder: 0,
      tagIds: [],
    })
    // Formular wird nach dem Speichern zurückgesetzt, Liste neu geladen
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue(''))
    expect(fetchContacts).toHaveBeenCalledTimes(2)
  })

  it('akzeptiert kurze Notrufnummern mit 3 Ziffern', async () => {
    const user = userEvent.setup()
    createContact.mockResolvedValue({ ...sammelstelle, id: 'new' })
    renderPage()
    await screen.findByText('Maria Muster')
    await user.type(screen.getByLabelText('Name'), 'Notruf')
    await user.type(screen.getByLabelText('Telefon'), '112')
    await user.click(screen.getByRole('button', { name: 'Kontakt anlegen' }))
    await waitFor(() => expect(createContact).toHaveBeenCalled())
    expect(createContact.mock.calls[0][0]).toMatchObject({ groupId: null, email: null, phone: '112' })
  })

  it('validiert: weder E-Mail noch Telefon, ungültige E-Mail / Telefonnummer', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Maria Muster')
    const submit = screen.getByRole('button', { name: 'Kontakt anlegen' })
    await user.type(screen.getByLabelText('Name'), 'Paul')
    expect(screen.getByText('Bitte mindestens E-Mail oder Telefonnummer angeben.')).toBeInTheDocument()
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('E-Mail'), 'kaputt')
    expect(screen.getByText('Die E-Mail-Adresse ist ungültig.')).toBeInTheDocument()
    expect(submit).toBeDisabled()
    await user.clear(screen.getByLabelText('E-Mail'))
    await user.type(screen.getByLabelText('Telefon'), 'abc')
    expect(screen.getByText(/Telefonnummer ist ungültig/)).toBeInTheDocument()
    expect(submit).toBeDisabled()
    await user.clear(screen.getByLabelText('Telefon'))
    await user.type(screen.getByLabelText('Telefon'), '11')
    expect(screen.getByText(/Telefonnummer ist ungültig/)).toBeInTheDocument()
    expect(submit).toBeDisabled()
    await user.clear(screen.getByLabelText('Telefon'))
    await user.type(screen.getByLabelText('Telefon'), '118')
    expect(submit).toBeEnabled()
    await user.clear(screen.getByLabelText('Reihenfolge'))
    await user.type(screen.getByLabelText('Reihenfolge'), '10000')
    expect(screen.getByText(/Reihenfolge/, { selector: 'p' })).toBeInTheDocument()
    expect(submit).toBeDisabled()
  })

  it('bearbeitet einen Kontakt vorbelegt und speichert über updateContact', async () => {
    const user = userEvent.setup()
    updateContact.mockResolvedValue(maria)
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Maria Muster bearbeiten' }))
    expect(screen.getByLabelText('Name')).toHaveValue('Maria Muster')
    expect(screen.getByLabelText('E-Mail')).toHaveValue('maria@example.org')
    expect(screen.getByLabelText('Gruppe')).toHaveValue('g1')
    await user.clear(screen.getByLabelText('Telefon'))
    await user.type(screen.getByLabelText('Telefon'), '+49 170 7654321')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(updateContact).toHaveBeenCalledTimes(1))
    expect(updateContact).toHaveBeenCalledWith('c1', expect.objectContaining({ phone: '+49 170 7654321', email: 'maria@example.org', groupId: 'g1' }))
  })

  it('Bearbeiten sendet pinned, hidden und sortOrder unverändert zurück, lässt unveränderte tagIds aber weg (Miniteam ohne Pin-Recht)', async () => {
    const user = userEvent.setup()
    const pinnedContact: Contact = { ...maria, pinned: true, hidden: true, sortOrder: 7, tagIds: ['t1', 't2'], role: 'Leitung' }
    fetchContacts.mockResolvedValue([pinnedContact])
    updateContact.mockResolvedValue(pinnedContact)
    renderPage('miniteam', { dioceseId: 'koeln' })
    await user.click(await screen.findByRole('button', { name: 'Maria Muster bearbeiten' }))
    expect(screen.getByLabelText('Funktion (Freitext)')).toHaveValue('Leitung')
    expect(screen.getByLabelText('Ausgeblendet')).toBeChecked()
    expect(screen.getByLabelText('Reihenfolge')).toHaveValue(7)
    expect(await screen.findByRole('button', { name: 'Notfall' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(updateContact).toHaveBeenCalledTimes(1))
    expect(updateContact).toHaveBeenCalledWith('c1', {
      name: 'Maria Muster',
      email: 'maria@example.org',
      phone: '+49 170 1234567',
      role: 'Leitung',
      groupId: 'g1',
      dioceseId: 'koeln',
      pinned: true,
      hidden: true,
      sortOrder: 7,
    })
    expect(updateContact.mock.calls[0][1]).not.toHaveProperty('tagIds')
  })

  it('Bearbeiten sendet geänderte Tags als neue Liste', async () => {
    const user = userEvent.setup()
    fetchContacts.mockResolvedValue([{ ...maria, tagIds: ['t1'] }])
    updateContact.mockResolvedValue(maria)
    renderPage('miniteam', { dioceseId: 'koeln' })
    await user.click(await screen.findByRole('button', { name: 'Maria Muster bearbeiten' }))
    await user.click(await screen.findByRole('button', { name: 'Anlaufstelle' }))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(updateContact).toHaveBeenCalledTimes(1))
    expect(updateContact.mock.calls[0][1]).toMatchObject({ tagIds: ['t1', 't2'] })
  })

  it('Bearbeiten: Reihenfolge der Tags ist egal, nicht auswählbare Tags blockieren nichts', async () => {
    const user = userEvent.setup()
    fetchContacts.mockResolvedValue([{ ...maria, tagIds: ['t2', 'fremd', 't1'] }])
    updateContact.mockResolvedValue(maria)
    renderPage('miniteam', { dioceseId: 'koeln' })
    await user.click(await screen.findByRole('button', { name: 'Maria Muster bearbeiten' }))
    await user.click(await screen.findByRole('button', { name: 'Notfall' }))
    await user.click(screen.getByRole('button', { name: 'Notfall' }))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(updateContact).toHaveBeenCalledTimes(1))
    expect(updateContact.mock.calls[0][1]).not.toHaveProperty('tagIds')
  })

  it('Bearbeiten: Abwählen aller Tags sendet eine leere Liste', async () => {
    const user = userEvent.setup()
    fetchContacts.mockResolvedValue([{ ...maria, tagIds: ['t1', 't2'] }])
    updateContact.mockResolvedValue(maria)
    renderPage('miniteam', { dioceseId: 'koeln' })
    await user.click(await screen.findByRole('button', { name: 'Maria Muster bearbeiten' }))
    await user.click(await screen.findByRole('button', { name: 'Notfall' }))
    await user.click(screen.getByRole('button', { name: 'Anlaufstelle' }))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(updateContact).toHaveBeenCalledTimes(1))
    expect(updateContact.mock.calls[0][1]).toHaveProperty('tagIds', [])
  })

  it('begrenzt die Auswahl auf höchstens 20 Tags', async () => {
    const user = userEvent.setup()
    const many = Array.from({ length: 21 }, (_, i) => ({ id: `x${i}`, name: `Tag ${i}`, createdBy: 'u', createdAt: '' }))
    fetchTags.mockResolvedValue(many)
    renderPage()
    await screen.findByText('Maria Muster')
    await user.type(screen.getByLabelText('Name'), 'Paul')
    await user.type(screen.getByLabelText('E-Mail'), 'paul@example.org')
    for (const t of many) await user.click(await screen.findByRole('button', { name: t.name }))
    expect(screen.getByText('Höchstens 20 Tags je Kontakt.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kontakt anlegen' })).toBeDisabled()
  })

  it('löscht erst nach Bestätigung', async () => {
    const user = userEvent.setup()
    deleteContact.mockResolvedValue(undefined)
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Maria Muster löschen' }))
    expect(deleteContact).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(deleteContact).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Maria Muster löschen' }))
    await user.click(screen.getByRole('button', { name: 'Endgültig löschen' }))
    await waitFor(() => expect(deleteContact).toHaveBeenCalledWith('c1'))
  })

  it('zeigt Speicherfehler verständlich an', async () => {
    const user = userEvent.setup()
    createContact.mockRejectedValue(new ApiError('Forbidden', 403))
    renderPage()
    await screen.findByText('Maria Muster')
    await user.type(screen.getByLabelText('Name'), 'Paul')
    await user.type(screen.getByLabelText('E-Mail'), 'paul@example.org')
    await user.click(screen.getByRole('button', { name: 'Kontakt anlegen' }))
    expect(await screen.findByText('Forbidden')).toBeInTheDocument()
  })

  it('zeigt bei fehlendem Backend-Endpunkt einen klaren Hinweis und sperrt das Anlegen', async () => {
    fetchContacts.mockRejectedValue(new ContactsUnavailableError(404))
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText('Backend-Endpunkt noch nicht verfügbar')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Name'), 'Paul')
    await user.type(screen.getByLabelText('E-Mail'), 'paul@example.org')
    expect(screen.getByRole('button', { name: 'Kontakt anlegen' })).toBeDisabled()
    expect(screen.queryByText('Noch keine Kontakte angelegt.')).not.toBeInTheDocument()
  })

  it('zeigt andere Ladefehler als Fehlermeldung', async () => {
    fetchContacts.mockRejectedValue(new ApiError('Forbidden', 403))
    renderPage()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Forbidden')).toBeInTheDocument()
  })

  it('Miniteam: Bistum ist auf das eigene Bistum festgelegt, Admin wählt frei', async () => {
    renderPage('miniteam', { dioceseId: 'koeln' })
    await screen.findByText('Maria Muster')
    expect(screen.getByLabelText('Bistum')).toBeDisabled()
    expect(screen.getByLabelText('Bistum')).toHaveValue('koeln')
  })

  it('Admin kann das Bistum wählen', async () => {
    renderPage('admin')
    await screen.findByText('Maria Muster')
    expect(screen.getByLabelText('Bistum')).toBeEnabled()
  })

  it('Angeheftet sperrt die Tag-Auswahl mit Hinweis, behält die Tags aber', async () => {
    const user = userEvent.setup()
    renderPage('admin')
    await screen.findByText('Maria Muster')
    await user.click(await screen.findByRole('button', { name: 'Notfall' }))
    expect(screen.queryByText('Angeheftet = für alle sichtbar, Tags werden ignoriert.')).not.toBeInTheDocument()
    await user.click(screen.getByLabelText('Angeheftet (für alle sichtbar)'))
    expect(screen.getByText('Angeheftet = für alle sichtbar, Tags werden ignoriert.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Notfall' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Notfall' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Anlaufstelle' })).toBeDisabled()
    await user.click(screen.getByLabelText('Angeheftet (für alle sichtbar)'))
    expect(screen.getByRole('button', { name: 'Notfall' })).toBeEnabled()
  })

  it('Bearbeiten eines angehefteten Kontakts: Tags gesperrt, unveränderte tagIds werden weggelassen', async () => {
    const user = userEvent.setup()
    const pinnedContact: Contact = { ...maria, pinned: true, tagIds: ['t1'] }
    fetchContacts.mockResolvedValue([pinnedContact])
    updateContact.mockResolvedValue(pinnedContact)
    renderPage('admin')
    await user.click(await screen.findByRole('button', { name: 'Maria Muster bearbeiten' }))
    expect(await screen.findByRole('button', { name: 'Notfall' })).toBeDisabled()
    expect(screen.getByText('Angeheftet = für alle sichtbar, Tags werden ignoriert.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(updateContact).toHaveBeenCalledTimes(1))
    expect(updateContact.mock.calls[0][1]).not.toHaveProperty('tagIds')
    expect(updateContact.mock.calls[0][1]).toMatchObject({ pinned: true })
  })

  it('Bistum ist beim Bearbeiten gesperrt (mit Hinweis), beim Anlegen frei wählbar', async () => {
    const user = userEvent.setup()
    renderPage('admin')
    await screen.findByText('Maria Muster')
    expect(screen.getByLabelText('Bistum')).toBeEnabled()
    expect(screen.queryByText('Bistum kann nach dem Anlegen nicht geändert werden.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Maria Muster bearbeiten' }))
    expect(screen.getByLabelText('Bistum')).toBeDisabled()
    expect(screen.getByLabelText('Bistum')).toHaveValue('koeln')
    expect(screen.getByText('Bistum kann nach dem Anlegen nicht geändert werden.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.getByLabelText('Bistum')).toBeEnabled()
  })
})
