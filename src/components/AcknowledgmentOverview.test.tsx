import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import type { AcknowledgmentRecipient } from '../types'

const fetchAcks = vi.fn()
// Abgelehnte Promises laufen nicht durch vi.fn (dessen Ergebnis-Tracking meldet sie als unbehandelt).
let rejectWith: Error | null = null
vi.mock('../api/announcements', () => ({
  fetchAnnouncementAcknowledgments: (...a: unknown[]) =>
    rejectWith ? Promise.reject(rejectWith) : fetchAcks(...a),
}))

const fetchGroups = vi.fn()
vi.mock('../api/groups', () => ({ fetchGroups: (...a: unknown[]) => fetchGroups(...a) }))

import { AcknowledgmentOverview } from './AcknowledgmentOverview'

const rec = (over: Partial<AcknowledgmentRecipient>): AcknowledgmentRecipient => ({
  uid: 'u', name: 'Name', role: 'leader', groupId: 'g1', groupName: null, acknowledgedAt: null, ...over,
})

function renderOverview() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AcknowledgmentOverview announcementId="a1" />
    </QueryClientProvider>,
  )
}

describe('AcknowledgmentOverview', () => {
  beforeEach(() => {
    fetchAcks.mockReset()
    fetchGroups.mockReset()
    fetchGroups.mockResolvedValue([{ id: 'g1', name: 'Gruppe A' }, { id: 'g2', name: 'Gruppe B' }])
    rejectWith = null
  })

  it('lädt erst nach dem Aufklappen', async () => {
    fetchAcks.mockResolvedValue([])
    renderOverview()
    expect(fetchAcks).not.toHaveBeenCalled()
    await userEvent.setup().click(screen.getByRole('button', { name: /Rückmeldungen anzeigen/ }))
    expect(fetchAcks).toHaveBeenCalledWith('a1')
  })

  it('trennt Geantwortet und Noch offen und zeigt den Zähler', async () => {
    fetchAcks.mockResolvedValue([
      rec({ uid: '1', name: 'Anna', acknowledgedAt: 1_700_000_000 }),
      rec({ uid: '2', name: 'Ben', groupId: 'g2' }),
      rec({ uid: '3', name: 'Cora', groupId: null }),
    ])
    renderOverview()
    await userEvent.setup().click(screen.getByRole('button', { name: /Rückmeldungen anzeigen/ }))
    expect(await screen.findByText('1 von 3 haben geantwortet')).toBeInTheDocument()
    const done = screen.getByRole('list', { name: 'Geantwortet' })
    const open = screen.getByRole('list', { name: 'Noch offen' })
    expect(within(done).getByText('Anna')).toBeInTheDocument()
    expect(within(done).getByText(/Gruppe A/)).toBeInTheDocument()
    expect(within(open).getByText('Ben')).toBeInTheDocument()
    expect(within(open).getByText(/Gruppe B/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Anteil der Rückmeldungen' })).toHaveAttribute('aria-valuenow', '33')
    expect(within(open).getByText('Cora')).toBeInTheDocument()
    expect(within(open).queryByText('Anna')).not.toBeInTheDocument()
  })

  it('zeigt einen Hinweis, wenn niemand angefragt wurde', async () => {
    fetchAcks.mockResolvedValue([])
    renderOverview()
    await userEvent.setup().click(screen.getByRole('button', { name: /Rückmeldungen anzeigen/ }))
    expect(await screen.findByText('Keine Personen für diese Rückmeldung gefunden.')).toBeInTheDocument()
  })

  it('zeigt bei sonstigen Fehlern eine allgemeine Meldung', async () => {
    rejectWith = new ApiError('boom', 500)
    renderOverview()
    await userEvent.setup().click(screen.getByRole('button', { name: /Rückmeldungen anzeigen/ }))
    expect(await screen.findByText(/Rückmeldungen konnten nicht geladen werden\./)).toBeInTheDocument()
  })

  it('lädt nach „Erneut versuchen" neu', async () => {
    rejectWith = new ApiError('boom', 500)
    renderOverview()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /Rückmeldungen anzeigen/ }))
    await screen.findByText(/konnten nicht geladen werden/)
    rejectWith = null
    fetchAcks.mockResolvedValue([rec({ name: 'Anna', acknowledgedAt: 1 })])
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByText('1 von 1 haben geantwortet')).toBeInTheDocument()
  })

  it('klappt wieder zu', async () => {
    fetchAcks.mockResolvedValue([rec({ name: 'Anna', acknowledgedAt: 1 })])
    renderOverview()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /Rückmeldungen anzeigen/ }))
    await screen.findByText('Anna')
    await user.click(screen.getByRole('button', { name: /Rückmeldungen ausblenden/ }))
    expect(screen.queryByText('Anna')).not.toBeInTheDocument()
  })
})
