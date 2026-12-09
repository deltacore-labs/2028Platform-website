import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const put = vi.fn()
vi.mock('../lib/api', () => ({ apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) } }))

import { fetchArchivedEmergencyReports, fetchEmergencyReports, resolveEmergencyReport, takeOverEmergencyReport } from './emergency'

describe('emergency api', () => {
  beforeEach(() => {
    get.mockReset()
    put.mockReset()
    put.mockResolvedValue({ data: { success: true } })
  })

  it('lädt die Notfälle ohne archivierte', async () => {
    get.mockResolvedValue({ data: { reports: [{ id: 'a' }] } })
    expect(await fetchEmergencyReports()).toEqual([{ id: 'a' }])
    expect(get).toHaveBeenLastCalledWith('/v1/emergency/reports')
  })

  it('lädt das Archiv mit include_archived und behält nur abgeschlossene Notfälle', async () => {
    get.mockResolvedValue({
      data: {
        reports: [
          { id: 'a', status: 'open', createdAt: 3 },
          { id: 'b', status: 'resolved', createdAt: 1 },
          { id: 'c', status: 'resolved', createdAt: 2 },
        ],
      },
    })
    const result = await fetchArchivedEmergencyReports()
    expect(get).toHaveBeenLastCalledWith('/v1/emergency/reports?include_archived=true')
    expect(result.map(r => r.id)).toEqual(['c', 'b'])
  })

  it('übernimmt per Status in_progress ohne Notiz', async () => {
    await takeOverEmergencyReport('r1')
    expect(put).toHaveBeenCalledWith('/v1/emergency/reports/r1/status', { status: 'in_progress' })
  })

  it('schließt mit getrimmter Abschlussnotiz (resolvedNote) ab', async () => {
    await resolveEmergencyReport('r1', '  Erste Hilfe geleistet  ')
    expect(put).toHaveBeenCalledWith('/v1/emergency/reports/r1/status', {
      status: 'resolved',
      resolvedNote: 'Erste Hilfe geleistet',
    })
  })

  it('schließt nie ohne Notiz ab (kein Request)', async () => {
    await expect(resolveEmergencyReport('r1', '   ')).rejects.toThrow('Bitte eintragen, was gemacht wurde.')
    expect(put).not.toHaveBeenCalled()
  })
})
