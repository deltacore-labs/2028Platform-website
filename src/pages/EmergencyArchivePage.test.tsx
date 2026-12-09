import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmergencyReport } from '../types'

const fetchArchivedEmergencyReports = vi.fn()
vi.mock('../api/emergency', () => ({
  fetchArchivedEmergencyReports: () => fetchArchivedEmergencyReports(),
}))

import { EmergencyArchivePage } from './EmergencyArchivePage'

function makeReport(overrides: Partial<EmergencyReport> = {}): EmergencyReport {
  return {
    id: 'r1',
    type: 'emergency',
    subtype: null,
    reporterUid: '',
    reporterName: 'Lena Kurz',
    reporterPhone: null,
    groupId: null,
    groupName: null,
    groupLeaders: [],
    lat: null,
    lng: null,
    status: 'resolved',
    createdAt: 1_700_000_000,
    assignedTo: 'u1',
    assignedToName: 'Max Mustermann',
    resolvedNote: 'Kreislauf stabilisiert',
    ...overrides,
  }
}

const reports = [
  makeReport({ id: 'a' }),
  makeReport({
    id: 'b',
    type: 'lost',
    reporterName: 'Tom Weit',
    assignedToName: 'Anna Schmidt',
    resolvedNote: 'Kind gefunden',
    createdAt: 1_710_000_000,
  }),
]

function renderPage(data: EmergencyReport[] | Error) {
  if (data instanceof Error) fetchArchivedEmergencyReports.mockImplementation(() => Promise.reject(data))
  else fetchArchivedEmergencyReports.mockResolvedValue(data)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><EmergencyArchivePage /></MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

describe('EmergencyArchivePage', () => {
  beforeEach(() => {
    fetchArchivedEmergencyReports.mockReset()
  })

  it('zeigt abgeschlossene Notfälle mit Übernehmer-Kürzel und Abschlussnotiz', async () => {
    renderPage(reports)
    const entry = (await screen.findByText('Kreislauf stabilisiert')).closest('li') as HTMLElement
    expect(within(entry).getByLabelText('Übernommen von MMU')).toBeInTheDocument()
    expect(within(entry).getByText(/Lena Kurz/)).toBeInTheDocument()
    expect(screen.getByText('Kind gefunden')).toBeInTheDocument()
    expect(screen.getByLabelText('Übernommen von ASC')).toBeInTheDocument()
  })

  it('zeigt nie den vollen Namen des Übernehmers', async () => {
    renderPage(reports)
    await screen.findByText('Kreislauf stabilisiert')
    expect(screen.queryByText(/Mustermann/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Schmidt/)).not.toBeInTheDocument()
  })

  it('verlinkt zurück zum Notfalldashboard', async () => {
    renderPage(reports)
    await screen.findByText('Kreislauf stabilisiert')
    expect(screen.getByRole('link', { name: /Notfalldashboard/ })).toHaveAttribute('href', '/admin/emergency')
  })

  it('durchsucht Kürzel und Notiz', async () => {
    const user = renderPage(reports)
    await screen.findByText('Kreislauf stabilisiert')
    const search = screen.getByRole('searchbox', { name: 'Archiv durchsuchen' })

    await user.type(search, 'asc')
    expect(screen.queryByText('Kreislauf stabilisiert')).not.toBeInTheDocument()
    expect(screen.getByText('Kind gefunden')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'kreislauf')
    expect(screen.getByText('Kreislauf stabilisiert')).toBeInTheDocument()
    expect(screen.queryByText('Kind gefunden')).not.toBeInTheDocument()
  })

  it('filtert nach Typ und zeigt einen Hinweis ohne Treffer', async () => {
    const user = renderPage(reports)
    await screen.findByText('Kreislauf stabilisiert')

    await user.selectOptions(screen.getByLabelText('Typ'), 'lost')
    expect(screen.queryByText('Kreislauf stabilisiert')).not.toBeInTheDocument()
    expect(screen.getByText('Kind gefunden')).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: 'Archiv durchsuchen' }), 'zzz')
    expect(screen.getByText('Keine Treffer für diese Filter.')).toBeInTheDocument()
  })

  it('filtert nach Zeitraum', async () => {
    const user = renderPage(reports)
    await screen.findByText('Kreislauf stabilisiert')
    // a: 14.11.2023, b: 09.03.2024
    await user.type(screen.getByLabelText('Von'), '2024-01-01')
    expect(screen.queryByText('Kreislauf stabilisiert')).not.toBeInTheDocument()
    expect(screen.getByText('Kind gefunden')).toBeInTheDocument()
  })

  it('zeigt die Trefferzahl', async () => {
    const user = renderPage(reports)
    expect(await screen.findByText('2 von 2 Einträgen')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Typ'), 'lost')
    expect(screen.getByText('1 von 2 Einträgen')).toBeInTheDocument()
  })

  it('zeigt einen Leer-Zustand ohne abgeschlossene Notfälle', async () => {
    renderPage([])
    expect(await screen.findByText('Noch keine abgeschlossenen Notfälle.')).toBeInTheDocument()
  })

  it('zeigt einen Fehler, wenn das Laden fehlschlägt', async () => {
    renderPage(new Error('Forbidden'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden')
  })
})
