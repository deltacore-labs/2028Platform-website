import type { EmergencyReport, EmergencyType } from '../types'
import { toInitials } from './initials'

export const EMERGENCY_TYPE_LABEL: Record<string, string> = {
  emergency: 'Notfall',
  lost: 'Vermisst',
  unwell: 'Unwohl',
}

export interface ArchiveFilter {
  /** Freitext (Kürzel, Notiz, Melder, Gruppe, Typ); mehrere Begriffe werden mit UND verknüpft. */
  query: string
  type: EmergencyType | 'all'
  /** Datum "JJJJ-MM-TT" (Lokalzeit), jeweils inklusive; leer = keine Grenze. */
  from: string
  to: string
}

/** Das Backend liefert createdAt in Sekunden, ältere Daten ggf. in Millisekunden. */
export function reportTimestampMs(timestamp: number): number {
  return timestamp < 1_000_000_000_000 ? timestamp * 1000 : timestamp
}

/** Archiv = abgeschlossene Notfälle, neueste zuerst. */
export function selectArchived(reports: EmergencyReport[]): EmergencyReport[] {
  return reports
    .filter(report => report.status === 'resolved')
    .sort((a, b) => reportTimestampMs(b.createdAt) - reportTimestampMs(a.createdAt))
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

// Der volle Übernehmer-Name wird bewusst nicht durchsucht, damit er nicht
// über die Suche erschlossen werden kann – gesucht wird nur über das Kürzel.
function searchText(report: EmergencyReport): string {
  return normalize([
    toInitials(report.assignedToName) ?? '',
    report.resolvedNote ?? '',
    report.reporterName,
    report.groupName ?? '',
    EMERGENCY_TYPE_LABEL[report.type] ?? report.type,
  ].join('\n'))
}

function startOfDay(date: string): number {
  return new Date(`${date}T00:00:00`).getTime()
}

function endOfDay(date: string): number {
  return new Date(`${date}T23:59:59.999`).getTime()
}

export function filterArchive(reports: EmergencyReport[], filter: ArchiveFilter): EmergencyReport[] {
  const terms = normalize(filter.query).split(/\s+/).filter(Boolean)
  const from = filter.from ? startOfDay(filter.from) : null
  const to = filter.to ? endOfDay(filter.to) : null

  return reports.filter(report => {
    if (filter.type !== 'all' && report.type !== filter.type) return false
    const createdAt = reportTimestampMs(report.createdAt)
    if (from !== null && createdAt < from) return false
    if (to !== null && createdAt > to) return false
    if (terms.length === 0) return true
    const text = searchText(report)
    return terms.every(term => text.includes(term))
  })
}
