import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const put = vi.fn()
vi.mock('../lib/api', () => ({ apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) } }))

import { fetchEmergencyArchive, fetchEmergencyReports, resolveEmergencyReport, takeOverEmergencyReport } from './emergency'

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

  it('lädt das Archiv der abgeschlossenen Notfälle', async () => {
    get.mockResolvedValue({ data: { reports: [{ id: 'z' }] } })
    expect(await fetchEmergencyArchive()).toEqual([{ id: 'z' }])
    expect(get).toHaveBeenLastCalledWith('/v1/emergency/reports/archive')
  })

  it('liefert ein leeres Archiv, wenn der Server keine Liste schickt', async () => {
    get.mockResolvedValue({ data: {} })
    expect(await fetchEmergencyArchive()).toEqual([])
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
