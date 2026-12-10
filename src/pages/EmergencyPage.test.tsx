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
vi.mock('../api/emergency', () => ({
  fetchEmergencyReports: () => fetchEmergencyReports(),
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
    }

    it('zeigt bei offenen Notfällen nur die Übersicht und Übernehmen', async () => {
      renderPage('malteser', [makeReport(withDetails)])
      expect(await screen.findByText('Max Melder')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Übernehmen' })).toBeInTheDocument()
      expect(screen.queryByText('+49 170 1234567')).not.toBeInTheDocument()
      expect(screen.queryByText('Gruppe Nord')).not.toBeInTheDocument()
      expect(screen.queryByText(/OpenStreetMap/)).not.toBeInTheDocument()
    })

    it('zeigt dem Übernehmer die Details', async () => {
      renderPage('malteser', [inProgress(withDetails)])
      expect(await screen.findByText('+49 170 1234567')).toBeInTheDocument()
      expect(screen.getByText('Gruppe Nord')).toBeInTheDocument()
    })

    it('zeigt anderen nur die Übersicht mit Bearbeiter-Kürzel', async () => {
      renderPage('miniteam', [inProgress({ ...withDetails, assignedTo: 'uid-other' })])
      expect(await screen.findByLabelText('Übernommen von ASC')).toBeInTheDocument()
      expect(screen.queryByText('+49 170 1234567')).not.toBeInTheDocument()
      expect(screen.queryByText('Gruppe Nord')).not.toBeInTheDocument()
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
})
