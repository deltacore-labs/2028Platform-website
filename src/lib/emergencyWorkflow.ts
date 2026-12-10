import type { AppUser, EmergencyReport } from '../types'
import { toInitials } from './initials'

/** Obergrenze der Abschlussnotiz (das Backend setzt aktuell keine Grenze). */
export const MAX_RESOLUTION_NOTE_LENGTH = 1000

export type ResolveCheck = { allowed: true; reason?: undefined } | { allowed: false; reason: string }

/** Übernehmen ist nur bei offenen Notfällen möglich. */
export function canTakeOver(report: Pick<EmergencyReport, 'status'>): boolean {
  return report.status === 'open'
}

/**
 * Wer darf abschließen? Abschließen gibt es erst nach dem Übernehmen (Status "in Bearbeitung"):
 * - Übernehmer (assignedTo === eigene UID)
 * - Admin Sonderfall: jeden laufenden Notfall (ebenfalls nur per Dialog mit Notiz + Bestätigung)
 * Alle anderen bekommen eine Begründung, die nie den vollen Namen des Übernehmers enthält.
 */
export function checkCanResolve(
  report: Pick<EmergencyReport, 'status' | 'assignedTo' | 'assignedToName'>,
  user: Pick<AppUser, 'uid' | 'role'> | null | undefined,
): ResolveCheck {
  if (report.status === 'resolved') {
    return { allowed: false, reason: 'Der Notfall ist bereits abgeschlossen.' }
  }
  if (!user) {
    return { allowed: false, reason: 'Nicht angemeldet.' }
  }
  if (report.status === 'open') {
    return { allowed: false, reason: 'Der Notfall muss zuerst übernommen werden.' }
  }
  if (user.role === 'admin') return { allowed: true }
  if (report.assignedTo && report.assignedTo === user.uid) return { allowed: true }

  const initials = toInitials(report.assignedToName)
  return {
    allowed: false,
    reason: initials
      ? `Nur der Übernehmer (${initials}) kann diesen Notfall abschließen.`
      : 'Nur der Übernehmer kann diesen Notfall abschließen.',
  }
}

/**
 * Wer sieht die Details (Telefon, Gruppe, Standort)? Erst nach dem Übernehmen: der Übernehmer
 * und Admins. Bei offenen Notfällen und für alle anderen gibt es nur die Übersicht.
 * Erledigte Notfälle bleiben unverändert sichtbar.
 */
export function canViewDetails(
  report: Pick<EmergencyReport, 'status' | 'assignedTo'>,
  user: Pick<AppUser, 'uid' | 'role'> | null | undefined,
): boolean {
  if (report.status === 'resolved') return true
  if (!user) return false
  if (report.status === 'open') return false
  return user.role === 'admin' || (!!report.assignedTo && report.assignedTo === user.uid)
}

export type NoteValidation = { valid: true; note: string } | { valid: false; error: string }

/** Abschlussnotiz ist Pflicht (nach Trim nicht leer) und längenbegrenzt. */
export function validateResolutionNote(input: string): NoteValidation {
  const note = input.trim()
  if (note === '') return { valid: false, error: 'Bitte eintragen, was gemacht wurde.' }
  if (note.length > MAX_RESOLUTION_NOTE_LENGTH) {
    return { valid: false, error: `Die Notiz darf höchstens ${MAX_RESOLUTION_NOTE_LENGTH} Zeichen lang sein.` }
  }
  return { valid: true, note }
}
