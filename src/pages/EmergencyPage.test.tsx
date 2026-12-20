import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmergencyReport, UserRole } from '../types'
import { makeUser } from '../test/fixtures'

const useAuth = vi.fn()
vi.mock('../context/AuthContext', () => ({ useAuth: () => useAuth() }))

const fetchEmergencyReports = vi.fn()
const takeOverEmergencyReport = vi.fn()
const resolveEmergencyReport = vi.fn()
const fetchEmergencyArchive = vi.fn()
vi.mock('../api/emergency', () => ({
  fetchEmergencyReports: () => fetchEmergencyReports(),
  fetchEmergencyArchive: () => fetchEmergencyArchive(),
  takeOverEmergencyReport: (...a: unknown[]) => takeOverEmergencyReport(...a),
  resolveEmergencyReport: (...a: unknown[]) => resolveEmergencyReport(...a),
}))

import { EmergencyPage } from './EmergencyPage'

function makeReport(overrides: Partial<EmergencyReport> = {}): EmergencyReport {
  return {
    id: 'r1',
    type: 'emergency',
    subtype: null,
    reporterUid: '',
    reporterName: 'Max Melder',
    reporterPhone: null,
    groupId: null,
    groupName: null,
    groupLeaders: [],
    lat: null,
    lng: null,
    status: 'open',
    createdAt: 1_700_000_000,
    assignedTo: null,
    ...overrides,
  }
}

function renderPage(role: UserRole, reports: EmergencyReport[], uid = 'uid-me') {
  useAuth.mockReturnValue({ firebaseUser: { uid }, appUser: makeUser(role, { uid }) })
  fetchEmergencyReports.mockResolvedValue(reports)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EmergencyPage />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

const inProgress = (overrides: Partial<EmergencyReport> = {}) =>
  makeReport({ status: 'in_progress', assignedTo: 'uid-me', assignedToName: 'Anna Schmidt', ...overrides })

describe('EmergencyPage Workflow', () => {
  beforeEach(() => {
    useAuth.mockReset()
    fetchEmergencyReports.mockReset()
    fetchEmergencyArchive.mockReset().mockResolvedValue([])
    takeOverEmergencyReport.mockReset().mockResolvedValue({ success: true })
    resolveEmergencyReport.mockReset().mockResolvedValue({ success: true })
  })

  describe('Übernehmen', () => {
    it('übernimmt einen offenen Notfall und bietet dort kein Abschließen an', async () => {
      const user = renderPage('malteser', [makeReport()])
      expect(screen.queryByRole('button', { name: /Abschließen/ })).not.toBeInTheDocument()
      await user.click(await screen.findByRole('button', { name: 'Übernehmen' }))
      expect(takeOverEmergencyReport).toHaveBeenCalledWith('r1')
    })

    it('zeigt den Übernehmer als 3-Buchstaben-Kürzel statt als vollen Namen', async () => {
      renderPage('malteser', [inProgress({ assignedTo: 'uid-other', assignedToName: 'Max Mustermann' })])
      expect(await screen.findByLabelText('Übernommen von MMU')).toHaveTextContent('MMU')
      expect(screen.queryByText(/Mustermann/)).not.toBeInTheDocument()
    })

    it('bietet Übernehmen nicht mehr an, wenn schon übernommen', async () => {
      renderPage('malteser', [inProgress()])
      await screen.findByLabelText('Übernommen von ASC')
      expect(screen.queryByRole('button', { name: 'Übernehmen' })).not.toBeInTheDocument()
    })
  })

  describe('Abschließen nur für den Übernehmer', () => {
    it('ist für den Übernehmer aktiv', async () => {
      renderPage('malteser', [inProgress()])
      expect(await screen.findByRole('button', { name: 'Abschließen' })).toBeEnabled()
    })

    it('ist für andere Einsatzkräfte nicht sichtbar; sie sehen, wer den Notfall bearbeitet (ohne vollen Namen)', async () => {
      renderPage('miniteam', [inProgress({ assignedTo: 'uid-other' })])
      expect(await screen.findByText('Wird bearbeitet von ASC.')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Abschließen/ })).not.toBeInTheDocument()
      expect(screen.queryByText(/Schmidt/)).not.toBeInTheDocument()
    })

    it('zeigt die Fehlermeldung des Servers, wenn das Backend die Berechtigung verweigert', async () => {
      resolveEmergencyReport.mockRejectedValue(new Error('Nur der Übernehmer kann diesen Notfall abschließen'))
      const user = renderPage('malteser', [inProgress()])
      await user.click(await screen.findByRole('button', { name: 'Abschließen' }))
      const dialog = screen.getByRole('dialog')
      await user.type(within(dialog).getByLabelText(/Was wurde gemacht\?/), 'Versorgt')
      await user.click(within(dialog).getByRole('checkbox'))
      await user.click(within(dialog).getByRole('button', { name: 'Notfall abschließen' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Nur der Übernehmer kann diesen Notfall abschließen')
    })
  })

  describe('Zweistufiger Abschluss mit Abschlussnotiz', () => {
    it('schließt nie direkt ab: Klick auf Abschließen öffnet nur den Dialog', async () => {
      const user = renderPage('malteser', [inProgress()])
      await user.click(await screen.findByRole('button', { name: 'Abschließen' }))
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(resolveEmergencyReport).not.toHaveBeenCalled()
    })

    it('speichert Notiz nach Bestätigung und schließt den Dialog', async () => {
      const user = renderPage('malteser', [inProgress()])
      await user.click(await screen.findByRole('button', { name: 'Abschließen' }))
      const dialog = screen.getByRole('dialog')
      await user.type(within(dialog).getByLabelText(/Was wurde gemacht\?/), 'Erste Hilfe geleistet')
      await user.click(within(dialog).getByRole('checkbox'))
      await user.click(within(dialog).getByRole('button', { name: 'Notfall abschließen' }))
      expect(resolveEmergencyReport).toHaveBeenCalledWith('r1', 'Erste Hilfe geleistet')
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('Abbrechen schließt den Dialog ohne Abschluss', async () => {
      const user = renderPage('malteser', [inProgress()])
      await user.click(await screen.findByRole('button', { name: 'Abschließen' }))
      await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(resolveEmergencyReport).not.toHaveBeenCalled()
    })
  })

  describe('Details erst nach dem Übernehmen', () => {
    const withDetails = {
      reporterPhone: '+49 170 1234567',
      groupName: 'Gruppe Nord',
      lat: 48.1,
      lng: 11.5,
      additionalInfo: 'Person am Boden, Eingang Nord',
    }

    it('zeigt bei offenen Notfällen nur die Übersicht und Übernehmen', async () => {
      renderPage('malteser', [makeReport(withDetails)])
      expect(await screen.findByText('Max Melder')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Übernehmen' })).toBeInTheDocument()
      expect(screen.queryByText('+49 170 1234567')).not.toBeInTheDocument()
      expect(screen.queryByText('Gruppe Nord')).not.toBeInTheDocument()
      expect(screen.queryByText('Person am Boden, Eingang Nord')).not.toBeInTheDocument()
      expect(screen.queryByText(/OpenStreetMap/)).not.toBeInTheDocument()
    })

    it('zeigt dem Übernehmer die Details', async () => {
      renderPage('malteser', [inProgress(withDetails)])
      expect(await screen.findByText('+49 170 1234567')).toBeInTheDocument()
      expect(screen.getByText('Gruppe Nord')).toBeInTheDocument()
    })

    it('zeigt dem Übernehmer die Nachricht des Absenders', async () => {
      renderPage('malteser', [inProgress(withDetails)])
      expect(await screen.findByText('Person am Boden, Eingang Nord')).toBeInTheDocument()
    })

    it('zeigt keine leere Nachrichten-Zeile, wenn der Absender nichts geschrieben hat', async () => {
      renderPage('malteser', [inProgress({ ...withDetails, additionalInfo: null })])
      expect(await screen.findByText('+49 170 1234567')).toBeInTheDocument()
      expect(screen.queryByText('Nachricht')).not.toBeInTheDocument()
    })

    it('zeigt anderen nur die Übersicht mit Bearbeiter-Kürzel', async () => {
      renderPage('miniteam', [inProgress({ ...withDetails, assignedTo: 'uid-other' })])
      expect(await screen.findByLabelText('Übernommen von ASC')).toBeInTheDocument()
      expect(screen.queryByText('+49 170 1234567')).not.toBeInTheDocument()
      expect(screen.queryByText('Gruppe Nord')).not.toBeInTheDocument()
      expect(screen.queryByText('Person am Boden, Eingang Nord')).not.toBeInTheDocument()
    })
  })

  describe('Admin-Sonderfall', () => {
    it('darf fremde, laufende Notfälle abschließen – nur über den Dialog; offene erst nach Übernehmen', async () => {
      const user = renderPage('admin', [
        makeReport({ id: 'open1' }),
        inProgress({ id: 'foreign', assignedTo: 'uid-other' }),
      ])
      const buttons = await screen.findAllByRole('button', { name: 'Abschließen' })
      expect(buttons).toHaveLength(1)
      expect(screen.getByRole('button', { name: 'Übernehmen' })).toBeInTheDocument()

      await user.click(buttons[0])
      expect(resolveEmergencyReport).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
  })

  it('zeigt die gespeicherte Abschlussnotiz bei erledigten Notfällen', async () => {
    renderPage('malteser', [
      makeReport({ status: 'resolved', assignedTo: 'uid-me', assignedToName: 'Anna Schmidt', resolvedNote: 'Person versorgt' }),
    ])
    expect(await screen.findByText('Person versorgt')).toBeInTheDocument()
    expect(screen.getByLabelText('Übernommen von ASC')).toBeInTheDocument()
  })

  describe('Archiv', () => {
    const archived = (overrides: Partial<EmergencyReport> = {}) =>
      makeReport({
        id: 'a1',
        status: 'resolved',
        reporterName: 'Erika Archiv',
        assignedTo: 'uid-other',
        assignedToName: 'Anna Schmidt',
        resolvedNote: 'Pflaster geklebt',
        additionalInfo: 'Knie aufgeschürft',
        groupName: 'Gruppe Nord',
        ...overrides,
      })

    it.each<UserRole>(['admin', 'miniteam'])('%s sieht den Archiv-Abschnitt, geladen wird erst beim Öffnen', async role => {
      const user = renderPage(role, [])
      await screen.findByText('Keine offenen Notfälle')
      expect(fetchEmergencyArchive).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'Archiv anzeigen' }))
      expect(await screen.findByText('Das Archiv ist leer.')).toBeInTheDocument()
      expect(fetchEmergencyArchive).toHaveBeenCalledTimes(1)
    })

    it('Malteser sehen kein Archiv', async () => {
      renderPage('malteser', [])
      await screen.findByText('Keine offenen Notfälle')
      expect(screen.queryByRole('button', { name: 'Archiv anzeigen' })).not.toBeInTheDocument()
    })

    it('zeigt archivierte Einsätze mit Absender, Nachricht, Gruppe und Abschlussnotiz', async () => {
      fetchEmergencyArchive.mockResolvedValue([archived()])
      const user = renderPage('admin', [])
      await user.click(await screen.findByRole('button', { name: 'Archiv anzeigen' }))
      const entry = (await screen.findByText(/Erika Archiv/)).closest('li') as HTMLElement
      expect(within(entry).getByText('Knie aufgeschürft')).toBeInTheDocument()
      expect(within(entry).getByText('Gruppe Nord')).toBeInTheDocument()
      expect(within(entry).getByText('Pflaster geklebt')).toBeInTheDocument()
      expect(within(entry).queryByText('Anna Schmidt')).not.toBeInTheDocument()
    })

    it('zeigt eine Fehlermeldung mit „Erneut versuchen“', async () => {
      fetchEmergencyArchive.mockRejectedValueOnce(new Error('Server kaputt')).mockResolvedValueOnce([archived()])
      const user = renderPage('miniteam', [])
      await user.click(await screen.findByRole('button', { name: 'Archiv anzeigen' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Server kaputt')
      await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
      expect(await screen.findByText(/Erika Archiv/)).toBeInTheDocument()
    })

    it('„Archiv ausblenden“ klappt den Abschnitt wieder ein', async () => {
      fetchEmergencyArchive.mockResolvedValue([archived()])
      const user = renderPage('admin', [])
      await user.click(await screen.findByRole('button', { name: 'Archiv anzeigen' }))
      await screen.findByText(/Erika Archiv/)
      await user.click(screen.getByRole('button', { name: 'Archiv ausblenden' }))
      expect(screen.queryByText(/Erika Archiv/)).not.toBeInTheDocument()
    })
  })
})
