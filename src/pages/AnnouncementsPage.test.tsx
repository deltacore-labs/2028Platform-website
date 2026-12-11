import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Announcement, Group, UserRole } from '../types'
import { makeUser } from '../test/fixtures'

const useAuth = vi.fn()
vi.mock('../context/AuthContext', () => ({ useAuth: () => useAuth() }))

const fetchAnnouncements = vi.fn()
const createAnnouncement = vi.fn()
vi.mock('../api/announcements', () => ({
  fetchAnnouncements: (...a: unknown[]) => fetchAnnouncements(...a),
  createAnnouncement: (...a: unknown[]) => createAnnouncement(...a),
  deleteAnnouncement: vi.fn(),
  archiveAnnouncement: vi.fn(),
  unarchiveAnnouncement: vi.fn(),
}))
const fetchGroups = vi.fn()
vi.mock('../api/groups', () => ({ fetchGroups: () => fetchGroups() }))
vi.mock('../api/tags', () => ({ fetchTags: vi.fn().mockResolvedValue([]) }))
vi.mock('../components/AcknowledgmentOverview', () => ({
  AcknowledgmentOverview: ({ announcementId }: { announcementId: string }) => <div>OVERVIEW:{announcementId}</div>,
}))

import { AnnouncementsPage } from './AnnouncementsPage'

const GROUPS = [
  { id: 'g1', name: 'Gruppe Alpha' },
  { id: 'g2', name: 'Gruppe Beta' },
] as Group[]

const announcement = (over: Partial<Announcement>): Announcement => ({
  id: 'a1', text: 'Bitte melden', priority: 'important', targetGroupIds: [], targetRoles: [],
  createdBy: 'uid-miniteam', createdAt: 1_700_000_000, isRead: false, archivedAt: null, ...over,
})

function renderPage(role: UserRole) {
  useAuth.mockReturnValue({ appUser: makeUser(role) })
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><AnnouncementsPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '+ Neu' }))
  await user.type(screen.getByPlaceholderText('Ankündigungstext…'), 'Wichtig!')
}

describe('AnnouncementsPage – Rückmeldung anfordern', () => {
  beforeEach(() => {
    useAuth.mockReset()
    fetchAnnouncements.mockReset().mockResolvedValue([])
    createAnnouncement.mockReset().mockResolvedValue({})
    fetchGroups.mockReset().mockResolvedValue(GROUPS)
  })

  it('zeigt die Zielauswahl erst nach Aktivieren von „Rückmeldung anfordern“; Leiter ist vorausgewählt', async () => {
    renderPage('miniteam')
    const user = userEvent.setup()
    await openForm(user)
    expect(screen.queryByText('Rückmeldung von')).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Rückmeldung anfordern' }))
    expect(screen.getByText('Rückmeldung von')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Leiter' })).toBeChecked()
  })

  it('sendet Rolle und ausgewählte Gruppen als Rückmelde-Ziel', async () => {
    renderPage('miniteam')
    const user = userEvent.setup()
    await openForm(user)
    await user.click(screen.getByRole('checkbox', { name: 'Rückmeldung anfordern' }))
    const fieldset = screen.getByRole('group', { name: 'Rückmeldung von' })
    await user.click(await within(fieldset).findByRole('checkbox', { name: 'Gruppe Beta' }))
    await user.click(screen.getByRole('button', { name: 'Senden' }))
    expect(createAnnouncement).toHaveBeenCalledTimes(1)
    expect(createAnnouncement.mock.calls[0][0]).toMatchObject({
      requiresAcknowledgment: true,
      acknowledgmentTargetRoles: ['leader'],
      acknowledgmentTargetGroupIds: ['g2'],
    })
  })

  it('sendet ohne Rückmeldung keine Rückmelde-Felder', async () => {
    renderPage('miniteam')
    const user = userEvent.setup()
    await openForm(user)
    await user.click(screen.getByRole('button', { name: 'Senden' }))
    const payload = createAnnouncement.mock.calls[0][0]
    expect(payload.requiresAcknowledgment).toBeUndefined()
    expect(payload.acknowledgmentTargetRoles).toBeUndefined()
    expect(payload.acknowledgmentTargetGroupIds).toBeUndefined()
  })

  it('verhindert das Senden, wenn weder Rolle noch Gruppe gewählt ist', async () => {
    renderPage('miniteam')
    const user = userEvent.setup()
    await openForm(user)
    await user.click(screen.getByRole('checkbox', { name: 'Rückmeldung anfordern' }))
    await user.click(screen.getByRole('checkbox', { name: 'Leiter' }))
    expect(screen.getByRole('button', { name: 'Senden' })).toBeDisabled()
    expect(screen.getByText('Bitte mindestens eine Rolle oder Gruppe für die Rückmeldung wählen.')).toBeInTheDocument()
  })

  it('Leitende sehen keine Gruppenauswahl (eigene Gruppe ist fest) und laden keine Gruppenliste', async () => {
    renderPage('leader')
    const user = userEvent.setup()
    await openForm(user)
    await user.click(screen.getByRole('checkbox', { name: 'Rückmeldung anfordern' }))
    expect(screen.queryByRole('checkbox', { name: 'Gruppe Alpha' })).not.toBeInTheDocument()
    expect(fetchGroups).not.toHaveBeenCalled()
  })

  it('Admin kann ebenfalls Gruppen für die Rückmeldung wählen', async () => {
    renderPage('admin')
    const user = userEvent.setup()
    await openForm(user)
    await user.click(screen.getByRole('checkbox', { name: 'Rückmeldung anfordern' }))
    expect(await screen.findByRole('checkbox', { name: 'Gruppe Alpha' })).toBeInTheDocument()
  })

  it('zeigt die Übersicht nur bei Ankündigungen mit angeforderter Rückmeldung', async () => {
    fetchAnnouncements.mockResolvedValue([
      announcement({ id: 'with', requiresAcknowledgment: true, acknowledgmentCount: 2 }),
      announcement({ id: 'without', text: 'Nur Info' }),
    ])
    renderPage('miniteam')
    expect(await screen.findByText('OVERVIEW:with')).toBeInTheDocument()
    expect(screen.queryByText('OVERVIEW:without')).not.toBeInTheDocument()
  })

  it('zeigt im Badge „x von y geantwortet"', async () => {
    fetchAnnouncements.mockResolvedValue([
      announcement({ id: 'with', requiresAcknowledgment: true, acknowledgmentCount: 3, acknowledgmentTotal: 12 }),
    ])
    renderPage('miniteam')
    expect(await screen.findByText(/3 von 12 geantwortet/)).toBeInTheDocument()
  })

  it('Leitende sehen die Übersicht nicht bei fremden Ankündigungen', async () => {
    fetchAnnouncements.mockResolvedValue([
      announcement({ id: 'fremd', createdBy: 'jemand-anders', requiresAcknowledgment: true }),
      announcement({ id: 'eigen', text: 'Meins', createdBy: 'uid-leader', requiresAcknowledgment: true }),
    ])
    renderPage('leader')
    expect(await screen.findByText('OVERVIEW:eigen')).toBeInTheDocument()
    expect(screen.queryByText('OVERVIEW:fremd')).not.toBeInTheDocument()
  })
})
