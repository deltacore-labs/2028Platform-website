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
vi.mock('../api/groups', () => ({ fetchGroups: vi.fn().mockResolvedValue([{ id: 'g1', name: 'Gruppe Eins' }]) }))
vi.mock('../api/dioceses', () => ({ fetchDioceses: vi.fn().mockResolvedValue([{ id: 'koeln', name: 'Köln', sortOrder: 1 }]) }))

import { ContactsPage } from './ContactsPage'
import { ContactsUnavailableError } from '../api/contacts'

const maria: Contact = {
  id: 'c1', name: 'Maria Muster', category: 'group_leader', email: 'maria@example.org', phone: '+49 170 1234567',
  note: null, groupId: 'g1', dioceseId: 'koeln', visibleToRoles: ['leader', 'miniteam', 'admin'],
}
const sammelstelle: Contact = {
  id: 'c2', name: 'Sammelstelle Petersplatz', category: 'sink', email: null, phone: '+39 06 123456',
  note: '8–20 Uhr', groupId: null, dioceseId: null, visibleToRoles: ['miniteam', 'admin'],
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
    for (const fn of [useAuth, fetchContacts, createContact, updateContact, deleteContact]) fn.mockReset()
    fetchContacts.mockResolvedValue([maria, sammelstelle])
  })

  it('listet Kontakte mit E-Mail- und Telefon-Links sowie Kategorie', async () => {
    renderPage()
    expect(await screen.findByText('Maria Muster')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'maria@example.org' })).toHaveAttribute('href', 'mailto:maria@example.org')
    expect(screen.getByRole('link', { name: '+49 170 1234567' })).toHaveAttribute('href', 'tel:+491701234567')
    expect(screen.getByText('Sammelstelle Petersplatz')).toBeInTheDocument()
    expect(screen.getAllByText('Senke (Anlaufstelle)').length).toBeGreaterThan(0)
  })

  it('filtert nach Kategorie und Suchbegriff', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Maria Muster')
    await user.selectOptions(screen.getByLabelText('Kategorie filtern'), 'sink')
    expect(screen.queryByText('Maria Muster')).not.toBeInTheDocument()
    expect(screen.getByText('Sammelstelle Petersplatz')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Kategorie filtern'), 'all')
    await user.type(screen.getByLabelText('Kontakte suchen'), 'maria')
    expect(screen.queryByText('Sammelstelle Petersplatz')).not.toBeInTheDocument()
    expect(screen.getByText('Maria Muster')).toBeInTheDocument()
  })

  it('legt einen Gruppenverantwortlichen mit E-Mail, Telefon und Rollen-Sichtbarkeit an', async () => {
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
    await user.click(screen.getByLabelText('Teilnehmer/innen'))
    await user.click(screen.getByLabelText('Malteser'))
    await user.click(submit)

    await waitFor(() => expect(createContact).toHaveBeenCalledTimes(1))
    expect(createContact).toHaveBeenCalledWith({
      name: 'Paul Beispiel',
      category: 'group_leader',
      email: 'paul@example.org',
      phone: '+49 171 5551234',
      note: null,
      groupId: 'g1',
      dioceseId: null,
      visibleToRoles: expect.arrayContaining(['miniteam', 'admin', 'leader', 'participant']),
    })
    expect(createContact.mock.calls[0][0].visibleToRoles).not.toContain('malteser')
    // Formular wird nach dem Speichern zurückgesetzt, Liste neu geladen
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue(''))
    expect(fetchContacts).toHaveBeenCalledTimes(2)
  })

  it('legt eine Senke ohne Gruppenbezug an (Gruppenfeld nur für Gruppenverantwortliche)', async () => {
    const user = userEvent.setup()
    createContact.mockResolvedValue({ ...sammelstelle, id: 'new' })
    renderPage()
    await screen.findByText('Maria Muster')
    await user.selectOptions(screen.getByLabelText('Kategorie'), 'sink')
    expect(screen.queryByLabelText('Gruppe')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Name'), 'Notfallambulanz')
    await user.type(screen.getByLabelText('Telefon'), '112 112')
    await user.click(screen.getByRole('button', { name: 'Kontakt anlegen' }))
    await waitFor(() => expect(createContact).toHaveBeenCalled())
    expect(createContact.mock.calls[0][0]).toMatchObject({ category: 'sink', groupId: null, email: null, phone: '112 112' })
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
  })

  it('bearbeitet einen Kontakt vorbelegt und speichert über updateContact', async () => {
    const user = userEvent.setup()
    updateContact.mockResolvedValue(maria)
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Maria Muster bearbeiten' }))
    expect(screen.getByLabelText('Name')).toHaveValue('Maria Muster')
    expect(screen.getByLabelText('E-Mail')).toHaveValue('maria@example.org')
    expect(screen.getByLabelText('Gruppe')).toHaveValue('g1')
    expect(screen.getByLabelText('Gruppenleitung')).toBeChecked()
    await user.clear(screen.getByLabelText('Telefon'))
    await user.type(screen.getByLabelText('Telefon'), '+49 170 7654321')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(updateContact).toHaveBeenCalledTimes(1))
    expect(updateContact).toHaveBeenCalledWith('c1', expect.objectContaining({ phone: '+49 170 7654321', email: 'maria@example.org', groupId: 'g1' }))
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
})
