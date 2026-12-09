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
 * Wer darf abschließen?
 * - Übernehmer (assignedTo === eigene UID) bei Status "in Bearbeitung"
 * - Admin Sonderfall: jeden offenen/laufenden Notfall (ebenfalls nur per Dialog mit Notiz + Bestätigung)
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
  if (user.role === 'admin') return { allowed: true }
  if (report.status === 'open') {
    return { allowed: false, reason: 'Der Notfall muss zuerst übernommen werden.' }
  }
  if (report.assignedTo && report.assignedTo === user.uid) return { allowed: true }

  const initials = toInitials(report.assignedToName)
  return {
    allowed: false,
    reason: initials
      ? `Nur der Übernehmer (${initials}) kann diesen Notfall abschließen.`
      : 'Nur der Übernehmer kann diesen Notfall abschließen.',
  }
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
