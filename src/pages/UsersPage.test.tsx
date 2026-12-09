import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeUser } from '../test/fixtures'

const get = vi.fn()
const put = vi.fn()
vi.mock('../lib/api', () => ({
  apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) },
}))
const useAuth = vi.fn()
vi.mock('../context/AuthContext', () => ({ useAuth: () => useAuth() }))

import { UsersPage } from './UsersPage'

const apiUser = (uid: string, name: string, tags: Array<{ id: string; name: string; groupId?: string | null }>) => ({
  uid, name, role: 'participant', group_id: null, phone: null, diocese_id: null,
  matrix_user_id: null, matrix_username: null, has_account: true, blocked: 0,
  show_in_contacts: false, last_seen_at: null, tags,
})

const BUS = { id: 't1', name: 'Bus 16' }
const KUECHE = { id: 't2', name: 'Küche' }
const GRP = { id: 'grp-1', name: 'Gruppe Nord', groupId: 'g1' }

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><UsersPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('UsersPage: Tags', () => {
  beforeEach(() => {
    get.mockReset().mockImplementation((url: string) => {
      if (url === '/v1/users') {
        return Promise.resolve({ data: [
          apiUser('u1', 'Anna', [BUS, GRP]),
          apiUser('u2', 'Berta', [KUECHE]),
          apiUser('u3', 'Clara', []),
        ] })
      }
      if (url === '/v1/tags') {
        return Promise.resolve({ data: { tags: [
          { ...BUS, createdBy: '', createdAt: '' },
          { ...KUECHE, createdBy: '', createdAt: '' },
          { ...GRP, createdBy: '', createdAt: '' },
        ] } })
      }
      return Promise.resolve({ data: [] })
    })
    put.mockReset().mockResolvedValue({ data: { success: true } })
    useAuth.mockReturnValue({ appUser: makeUser('miniteam', { uid: 'me' }) })
  })

  it('durchsucht die Personenliste auch nach Tag-Namen', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Anna')
    await user.type(screen.getByPlaceholderText('Name oder Tag suchen…'), 'küche')
    expect(screen.queryByText('Anna')).toBeNull()
    expect(screen.getByText('Berta')).toBeTruthy()
  })

  it('verlinkt bei Tag-Filter auf die Ankündigung mit vorausgewähltem Tag', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Anna')
    expect(screen.queryByRole('link', { name: /Nachricht an/ })).toBeNull()
    await user.click(await screen.findByRole('button', { name: /Küche/ }))
    const link = await screen.findByRole('link', { name: /Nachricht an \d+ Person/ })
    expect(link.getAttribute('href')).toBe('/announcements?tags=t2')
  })

  it('fügt mehreren ausgewählten Personen auf einmal einen Tag hinzu', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Anna')
    await user.click(screen.getByLabelText('Anna auswählen'))
    await user.click(screen.getByLabelText('Clara auswählen'))
    expect(screen.getByText('2 Personen ausgewählt')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Tags hinzufügen' }))
    const dialog = screen.getByRole('dialog')
    // Gruppen-Tags sind nie wählbar
    expect(within(dialog).queryByText('Gruppe Nord')).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: 'Küche' }))
    await user.click(within(dialog).getByRole('button', { name: 'Hinzufügen' }))

    await waitFor(() => expect(put).toHaveBeenCalledTimes(2))
    expect(put).toHaveBeenCalledWith('/v1/users/u1/tags', { tag_ids: ['t1', 't2'] })
    expect(put).toHaveBeenCalledWith('/v1/users/u3/tags', { tag_ids: ['t2'] })
    expect(await screen.findByRole('status')).toHaveTextContent('2 Personen getaggt')
  })

  it('wählt mit der Kopf-Checkbox alle gefilterten Personen aus und entfernt einen Tag', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Anna')
    await user.type(screen.getByPlaceholderText('Name oder Tag suchen…'), 'bus')
    await user.click(screen.getByLabelText('Alle angezeigten Personen auswählen'))
    expect(screen.getByText('1 Person ausgewählt')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Tags entfernen' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /Bus 16/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Entfernen' }))

    // Gruppen-Tag wird nicht mitgeschickt
    await waitFor(() => expect(put).toHaveBeenCalledWith('/v1/users/u1/tags', { tag_ids: [] }))
    expect(put).toHaveBeenCalledTimes(1)
  })

  it('meldet fehlgeschlagene Personen bei der Sammelaktion', async () => {
    put.mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }))
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Anna')
    await user.click(screen.getByLabelText('Clara auswählen'))
    await user.click(screen.getByRole('button', { name: 'Tags hinzufügen' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Küche' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hinzufügen' }))
    expect(await screen.findByRole('status')).toHaveTextContent('1 fehlgeschlagen (Forbidden)')
    // bleibt zur Wiederholung ausgewählt
    expect(screen.getByText('1 Person ausgewählt')).toBeTruthy()
  })
})
