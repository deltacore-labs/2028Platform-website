import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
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
      <MemoryRouter><EmergencyPage /></MemoryRouter>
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

    it('ist für andere Einsatzkräfte deaktiviert und erklärt warum (ohne vollen Namen)', async () => {
      renderPage('miniteam', [inProgress({ assignedTo: 'uid-other' })])
      expect(await screen.findByRole('button', { name: 'Abschließen' })).toBeDisabled()
      expect(screen.getByText('Nur der Übernehmer (ASC) kann diesen Notfall abschließen.')).toBeInTheDocument()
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

  describe('Admin-Sonderfall', () => {
    it('darf fremde und offene Notfälle abschließen – aber ebenfalls nur über den Dialog', async () => {
      const user = renderPage('admin', [
        makeReport({ id: 'open1' }),
        inProgress({ id: 'foreign', assignedTo: 'uid-other' }),
      ])
      const buttons = await screen.findAllByRole('button', { name: 'Abschließen' })
      expect(buttons).toHaveLength(2)
      buttons.forEach(button => expect(button).toBeEnabled())

      await user.click(buttons[0])
      expect(resolveEmergencyReport).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
  })

  it('verlinkt auf das Notfall-Archiv', async () => {
    renderPage('malteser', [])
    expect(await screen.findByRole('link', { name: /Archiv/ })).toHaveAttribute('href', '/admin/emergency/archive')
  })

  it('zeigt abgeschlossene Notfälle nicht mehr im Dashboard (liegen im Archiv)', async () => {
    renderPage('malteser', [makeReport({ status: 'resolved', resolvedNote: 'Person versorgt' })])
    await screen.findByText('Keine offenen Notfälle')
    expect(screen.queryByText('Person versorgt')).not.toBeInTheDocument()
  })
})
