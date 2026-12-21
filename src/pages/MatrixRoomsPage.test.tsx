import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppUser, Diocese, Group, MatrixRoom } from '../types'
import { makeUser } from '../test/fixtures'
import { ApiError } from '../lib/api'

const fetchMatrixRooms = vi.fn()
const createMatrixRoom = vi.fn()
const setMatrixRoomLeaders = vi.fn()
const deleteMatrixRoom = vi.fn()
const enforceMatrixRoles = vi.fn()
const useAuth = vi.fn()
vi.mock('../context/AuthContext', () => ({ useAuth: () => useAuth() }))
// Abgelehnte Promises laufen nicht durch vi.fn (dessen Ergebnis-Tracking meldet sie als unbehandelt).
let rejectListWith: Error | null = null
vi.mock('../api/matrixRooms', async importOriginal => {
  const actual = await importOriginal<typeof import('../api/matrixRooms')>()
  return {
    ...actual,
    fetchMatrixRooms: () => (rejectListWith ? Promise.reject(rejectListWith) : fetchMatrixRooms()),
    createMatrixRoom: (...a: unknown[]) => createMatrixRoom(...a),
    setMatrixRoomLeaders: (...a: unknown[]) => setMatrixRoomLeaders(...a),
    deleteMatrixRoom: (...a: unknown[]) => deleteMatrixRoom(...a),
    enforceMatrixRoles: (...a: unknown[]) => enforceMatrixRoles(...a),
  }
})
const fetchAllUsers = vi.fn()
vi.mock('../api/users', () => ({ fetchAllUsers: () => fetchAllUsers() }))
const fetchGroups = vi.fn()
vi.mock('../api/groups', () => ({ fetchGroups: () => fetchGroups() }))
const fetchDioceses = vi.fn()
vi.mock('../api/dioceses', () => ({ fetchDioceses: () => fetchDioceses() }))

import { MatrixRoomsPage } from './MatrixRoomsPage'

const room = (over: Partial<MatrixRoom>): MatrixRoom => ({
  id: 'r', name: 'Raum', kind: 'hotel', refId: null, matrixRoomId: null, leaderUids: [], ...over,
})

const USERS: AppUser[] = [
  makeUser('leader', { uid: 'l1', name: 'Anna Leiter', groupId: 'g1', dioceseId: 'd1', matrixUserId: '@anna:server' }),
  makeUser('leader', { uid: 'l2', name: 'Ben Leiter', groupId: 'g2', dioceseId: 'd1' }),
  makeUser('leader', { uid: 'l3', name: 'Cora Leiter', groupId: 'g1', dioceseId: 'd1', matrixUserId: '@cora:server' }),
  makeUser('miniteam', { uid: 'm1', name: 'Max Miniteam' }),
  makeUser('participant', { uid: 'p1', name: 'Paula Teilnehmerin' }),
]
const GROUPS = [{ id: 'g1', name: 'Gruppe Alpha' }, { id: 'g2', name: 'Gruppe Beta' }] as Group[]
const DIOCESES: Diocese[] = [{ id: 'd1', name: 'Bistum Eins', sortOrder: 0 }]

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MatrixRoomsPage />
    </QueryClientProvider>,
  )
}

describe('MatrixRoomsPage', () => {
  beforeEach(() => {
    rejectListWith = null
    useAuth.mockReturnValue({ appUser: makeUser('miniteam', { uid: 'me' }) })
    enforceMatrixRoles.mockReset().mockResolvedValue({ locked: 0, failed: [] })
    fetchMatrixRooms.mockReset().mockResolvedValue([])
    createMatrixRoom.mockReset().mockResolvedValue(room({}))
    setMatrixRoomLeaders.mockReset().mockResolvedValue(room({}))
    deleteMatrixRoom.mockReset().mockResolvedValue({})
    fetchAllUsers.mockReset().mockResolvedValue(USERS)
    fetchGroups.mockReset().mockResolvedValue(GROUPS)
    fetchDioceses.mockReset().mockResolvedValue(DIOCESES)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })

  it('gruppiert Räume nach Hotel, Bistum und Gruppe', async () => {
    fetchMatrixRooms.mockResolvedValue([
      room({ id: '1', name: 'Hotel Roma', kind: 'hotel' }),
      room({ id: '2', name: 'Bistum Eins Raum', kind: 'diocese', refId: 'd1' }),
      room({ id: '3', name: 'Alpha Chat', kind: 'group', refId: 'g1' }),
    ])
    renderPage()
    const hotel = await screen.findByRole('region', { name: 'Hotel' })
    expect(within(hotel).getByText('Hotel Roma')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Bistum' })).getByText('Bistum Eins Raum')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Gruppe' })).getByText('Alpha Chat')).toBeInTheDocument()
  })

  it('durchsucht Räume nach Name', async () => {
    fetchMatrixRooms.mockResolvedValue([
      room({ id: '1', name: 'Hotel Roma' }),
      room({ id: '3', name: 'Alpha Chat', kind: 'group', refId: 'g1' }),
    ])
    renderPage()
    await screen.findByText('Hotel Roma')
    await userEvent.setup().type(screen.getByPlaceholderText('Räume suchen…'), 'alpha')
    expect(screen.queryByText('Hotel Roma')).not.toBeInTheDocument()
    expect(screen.getByText('Alpha Chat')).toBeInTheDocument()
  })

  it('legt einen Gruppenraum an und übernimmt den Gruppennamen als Vorschlag', async () => {
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '+ Neuer Raum' }))
    await user.selectOptions(screen.getByLabelText('Art'), 'group')
    await user.selectOptions(await screen.findByLabelText('Gruppe'), 'g2')
    expect(screen.getByLabelText('Name')).toHaveValue('Gruppe Beta')
    await user.click(screen.getByRole('button', { name: 'Raum anlegen' }))
    expect(createMatrixRoom).toHaveBeenCalledWith({ name: 'Gruppe Beta', kind: 'group', refId: 'g2' })
  })

  it('legt einen Hotelraum ohne Zuordnung an und verlangt einen Namen', async () => {
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '+ Neuer Raum' }))
    expect(screen.getByRole('button', { name: 'Raum anlegen' })).toBeDisabled()
    await user.type(screen.getByLabelText('Name'), 'Hotel Roma')
    await user.click(screen.getByRole('button', { name: 'Raum anlegen' }))
    expect(createMatrixRoom).toHaveBeenCalledWith({ name: 'Hotel Roma', kind: 'hotel', refId: null })
  })

  it('verlangt bei Bistum/Gruppe eine Zuordnung', async () => {
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '+ Neuer Raum' }))
    await user.selectOptions(screen.getByLabelText('Art'), 'diocese')
    await user.type(screen.getByLabelText('Name'), 'Etwas')
    expect(screen.getByRole('button', { name: 'Raum anlegen' })).toBeDisabled()
  })

  it('bietet nur Leiter zur Zuordnung an (kein Miniteam, keine Teilnehmenden) und speichert die Auswahl', async () => {
    fetchMatrixRooms.mockResolvedValue([room({ id: 'r1', name: 'Hotel Roma', leaderUids: ['l1'] })])
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Leiter zuordnen: Hotel Roma' }))
    const panel = await screen.findByRole('group', { name: 'Leiter von Hotel Roma' })
    expect(within(panel).getByRole('checkbox', { name: /Anna Leiter/ })).toBeChecked()
    expect(within(panel).getByRole('checkbox', { name: /Ben Leiter/ })).not.toBeChecked()
    expect(within(panel).queryByText(/Max Miniteam/)).not.toBeInTheDocument()
    expect(within(panel).queryByText(/Paula/)).not.toBeInTheDocument()
    await user.click(within(panel).getByRole('checkbox', { name: /Ben Leiter/ }))
    await user.click(within(panel).getByRole('checkbox', { name: /Anna Leiter/ }))
    await user.click(screen.getByRole('button', { name: 'Zuordnung speichern' }))
    expect(setMatrixRoomLeaders).toHaveBeenCalledWith('r1', ['l2'])
  })

  it('kennzeichnet Leiter ohne Matrix-Konto', async () => {
    fetchMatrixRooms.mockResolvedValue([room({ id: 'r1', name: 'Hotel Roma' })])
    renderPage()
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Leiter zuordnen: Hotel Roma' }))
    const panel = await screen.findByRole('group', { name: 'Leiter von Hotel Roma' })
    expect(within(panel).getAllByText('kein Matrix-Konto')).toHaveLength(1)
    expect(within(panel).getByRole('checkbox', { name: /Ben Leiter.*kein Matrix-Konto/ })).toBeInTheDocument()
  })

  it('übernimmt per Knopf die Leiter der Gruppe bei Gruppenräumen', async () => {
    fetchMatrixRooms.mockResolvedValue([room({ id: 'r3', name: 'Alpha Chat', kind: 'group', refId: 'g1' })])
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Leiter zuordnen: Alpha Chat' }))
    await user.click(await screen.findByRole('button', { name: 'Leiter der Gruppe übernehmen' }))
    await user.click(screen.getByRole('button', { name: 'Zuordnung speichern' }))
    expect(setMatrixRoomLeaders).toHaveBeenCalledWith('r3', ['l1', 'l3'])
  })

  it('entfernt beim Speichern zugeordnete Personen, die kein Leiter mehr sind', async () => {
    fetchMatrixRooms.mockResolvedValue([room({ id: 'r1', name: 'Hotel Roma', leaderUids: ['m1', 'l1'] })])
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Leiter zuordnen: Hotel Roma' }))
    expect(await screen.findByText(/Max Miniteam.*kein Leiter/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Zuordnung speichern' }))
    expect(setMatrixRoomLeaders).toHaveBeenCalledWith('r1', ['l1'])
  })

  it('weist auf Räume hin, die auf dem Matrix-Server noch fehlen', async () => {
    fetchMatrixRooms.mockResolvedValue([
      room({ id: 'r1', name: 'Hotel Roma', matrixRoomId: null }),
      room({ id: 'r2', name: 'Hotel Napoli', matrixRoomId: '!abc:server' }),
    ])
    renderPage()
    expect(await screen.findAllByText(/Noch nicht auf dem Matrix-Server angelegt/)).toHaveLength(1)
  })

  it('löscht einen Raum nach Bestätigung', async () => {
    fetchMatrixRooms.mockResolvedValue([room({ id: 'r1', name: 'Hotel Roma' })])
    renderPage()
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Raum löschen: Hotel Roma' }))
    expect(deleteMatrixRoom).toHaveBeenCalledWith('r1')
  })

  it.each([404, 501])('zeigt bei Status %s eine verständliche Meldung statt der Liste', async status => {
    rejectListWith = new ApiError('x', status)
    renderPage()
    expect(await screen.findByText(/noch nicht verfügbar/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Neuer Raum' })).not.toBeInTheDocument()
  })

  it('zeigt bei anderen Fehlern eine allgemeine Meldung', async () => {
    rejectListWith = new ApiError('x', 500)
    renderPage()
    expect(await screen.findByText('Räume konnten nicht geladen werden.')).toBeInTheDocument()
  })

  describe('Rollen durchsetzen', () => {
    it('ist nur für Admins sichtbar', async () => {
      renderPage()
      await screen.findByRole('button', { name: '+ Neuer Raum' })
      expect(screen.queryByRole('button', { name: 'Rollen durchsetzen' })).not.toBeInTheDocument()
    })

    it('führt erst nach Bestätigung aus und zeigt das Ergebnis', async () => {
      useAuth.mockReturnValue({ appUser: makeUser('admin', { uid: 'me' }) })
      enforceMatrixRoles.mockResolvedValue({ locked: 3, failed: [] })
      renderPage()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'Rollen durchsetzen' }))
      expect(enforceMatrixRoles).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'Jetzt durchsetzen' }))
      expect(await screen.findByRole('status')).toHaveTextContent('3 Konten gesperrt.')
      expect(enforceMatrixRoles).toHaveBeenCalledTimes(1)
      await user.click(screen.getByRole('button', { name: 'Schließen' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('zeigt 503 als Fehler und nicht als Erfolg', async () => {
      useAuth.mockReturnValue({ appUser: makeUser('admin', { uid: 'me' }) })
      enforceMatrixRoles.mockRejectedValue(new ApiError('Matrix administration is not configured', 503))
      renderPage()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'Rollen durchsetzen' }))
      await user.click(screen.getByRole('button', { name: 'Jetzt durchsetzen' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Matrix-Administration ist auf dem Server nicht konfiguriert.')
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
  })
})
