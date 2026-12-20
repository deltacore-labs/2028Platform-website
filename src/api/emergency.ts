import { apiClient } from '../lib/api'
import { validateResolutionNote } from '../lib/emergencyWorkflow'
import type { EmergencyReport } from '../types'

export const fetchEmergencyReports = () =>
  apiClient
    .get<{ reports: EmergencyReport[] }>('/v1/emergency/reports')
    .then(r => r.data.reports ?? [])

/** Notfall übernehmen: Status `in_progress`; das Backend setzt assignedTo/assignedToName. */
export const takeOverEmergencyReport = (id: string) =>
  apiClient.put(`/v1/emergency/reports/${id}/status`, { status: 'in_progress' }).then(r => r.data)

/**
 * Notfall abschließen. Abschließen gibt es nur mit Abschlussnotiz („Was wurde gemacht?“),
 * deshalb gibt es keine generische Status-Funktion mehr, mit der man direkt auf `resolved` setzen könnte.
 * Die Notiz geht als `resolvedNote` an das Backend.
 */
export async function resolveEmergencyReport(id: string, note: string) {
  const result = validateResolutionNote(note)
  if (!result.valid) throw new Error(result.error)
  const { data } = await apiClient.put(`/v1/emergency/reports/${id}/status`, {
    status: 'resolved',
    resolvedNote: result.note,
  })
  return data
}

/** Archiv der abgeschlossenen Notfälle, neueste zuerst. Nur Admin und Miniteam (sonst 403). */
export const fetchEmergencyArchive = () =>
  apiClient
    .get<{ reports: EmergencyReport[] }>('/v1/emergency/reports/archive')
    .then(r => r.data.reports ?? [])
