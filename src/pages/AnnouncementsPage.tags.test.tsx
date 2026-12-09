import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeUser } from '../test/fixtures'

const get = vi.fn()
const post = vi.fn()
vi.mock('../lib/api', () => ({
  apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}))
const useAuth = vi.fn()
vi.mock('../context/AuthContext', () => ({ useAuth: () => useAuth() }))

import { AnnouncementsPage } from './AnnouncementsPage'

const apiUser = (uid: string, groupId: string | null, tags: Array<{ id: string; name: string }>, hasAccount = true) => ({
  uid, name: uid, role: 'participant', group_id: groupId, phone: null, diocese_id: null,
  matrix_user_id: null, matrix_username: null, has_account: hasAccount, blocked: 0,
  show_in_contacts: false, last_seen_at: null, tags,
})

const BUS = { id: 't1', name: 'Bus 16' }
const KUECHE = { id: 't2', name: 'Küche' }
const LEER = { id: 't3', name: 'Leer' }

function renderPage(url = '/announcements') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}><AnnouncementsPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

async function openForm() {
  const user = userEvent.setup()
  renderPage()
  await user.click(await screen.findByRole('button', { name: '+ Neu' }))
  return user
}

describe('AnnouncementsPage: Tag-Zielgruppe', () => {
  beforeEach(() => {
    get.mockReset().mockImplementation((url: string) => {
      if (url === '/v1/users') {
        return Promise.resolve({ data: [
          apiUser('u1', 'g1', [BUS]),
          apiUser('u2', 'g2', [BUS, KUECHE], false),
          apiUser('u3', null, [KUECHE]),
          apiUser('u4', null, []),
        ] })
      }
      if (url === '/v1/tags') {
        return Promise.resolve({ data: { tags: [BUS, KUECHE, LEER].map(t => ({ ...t, createdBy: '', createdAt: '' })) } })
      }
      if (url === '/v1/groups') return Promise.resolve({ data: [{ id: 'g1', name: 'Gruppe 1' }, { id: 'g2', name: 'Gruppe 2' }] })
      if (url.startsWith('/v1/announcements')) return Promise.resolve({ data: { announcements: [] } })
      return Promise.resolve({ data: [] })
    })
    post.mockReset().mockResolvedValue({ data: {} })
    useAuth.mockReturnValue({ appUser: makeUser('miniteam') })
  })

  it('öffnet das Formular mit vorausgewählten Tags aus ?tags=', async () => {
    renderPage('/announcements?tags=t2')
    expect(await screen.findByPlaceholderText('Ankündigungstext…')).toBeTruthy()
    expect(await screen.findByTestId('recipient-preview')).toHaveTextContent('2 Personen')
  })

  it('zeigt ohne Auswahl alle Personen als Empfänger', async () => {
    await openForm()
    expect(await screen.findByTestId('recipient-preview')).toHaveTextContent('Empfänger: alle – 4 Personen')
    expect(screen.getByTestId('recipient-preview')).toHaveTextContent('4 Personen')
  })

  it('zeigt die Personenzahl je Tag und aktualisiert die Vorschau bei Tag-Auswahl', async () => {
    const user = await openForm()
    await user.click(await screen.findByRole('button', { name: /Küche/ }))
    expect(screen.getByRole('button', { name: /Küche/ })).toHaveTextContent('2')
    expect(screen.getByTestId('recipient-preview')).toHaveTextContent('2 Personen')
    await user.click(screen.getByRole('button', { name: /Bus 16/ }))
    // u1, u2, u3 (u2 hat beide Tags, zählt einmal), davon 2 mit App-Konto
    expect(screen.getByTestId('recipient-preview')).toHaveTextContent('3 Personen')
    expect(screen.getByTestId('recipient-preview')).toHaveTextContent('2 mit App-Konto')
  })

  it('vereinigt Gruppen- und Tag-Ziele in der Vorschau', async () => {
    const user = await openForm()
    await user.click(await screen.findByRole('button', { name: /Küche/ }))
    await user.click(screen.getByLabelText('Gruppe 1'))
    // Küche: u2, u3 + Gruppe 1: u1
    expect(screen.getByTestId('recipient-preview')).toHaveTextContent('3 Personen')
  })

  it('warnt und sperrt Senden, wenn die Auswahl niemanden erreicht', async () => {
    const user = await openForm()
    await user.type(screen.getByPlaceholderText('Ankündigungstext…'), 'Hallo')
    await user.click(await screen.findByRole('button', { name: /Leer/ }))
    expect(screen.getByTestId('recipient-preview')).toHaveTextContent('Keine Person')
    expect(screen.getByRole('button', { name: 'Senden' })).toBeDisabled()
  })

  it('sendet die gewählten Tag-IDs', async () => {
    const user = await openForm()
    await user.type(screen.getByPlaceholderText('Ankündigungstext…'), 'Hallo')
    await user.click(await screen.findByRole('button', { name: /Bus 16/ }))
    await user.click(screen.getByRole('button', { name: 'Senden' }))
    await waitFor(() => expect(post).toHaveBeenCalled())
    expect(post.mock.calls[0][1]).toMatchObject({ text: 'Hallo', target_tag_ids: ['t1'] })
  })

  it('zeigt keine Tag-Auswahl für Gruppenleitungen', async () => {
    useAuth.mockReturnValue({ appUser: makeUser('leader') })
    await openForm()
    expect(screen.queryByTestId('recipient-preview')).toBeNull()
    expect(screen.queryByRole('button', { name: /Bus 16/ })).toBeNull()
  })
})
