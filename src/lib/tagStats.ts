import type { AppUser } from '../types'
import { isSystemTag } from './tagFilter'

/** Anzahl Personen je Tag-ID (aus der geladenen Nutzerliste). */
export function countUsersPerTag(users: AppUser[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const u of users) {
    for (const t of u.tags ?? []) counts.set(t.id, (counts.get(t.id) ?? 0) + 1)
  }
  return counts
}

export type RecipientEstimate = { total: number; withAccount: number }

/**
 * Schätzt die Empfänger einer Ankündigung clientseitig.
 * Wie im Backend: Gruppen- und Tag-Ziele werden vereinigt (ODER); ohne Auswahl
 * geht die Nachricht an alle. Anonyme Gäste sind nicht in der Nutzerliste und
 * werden daher nicht mitgezählt.
 */
export function estimateRecipients(
  users: AppUser[],
  target: { tagIds: string[]; groupIds: string[] },
): RecipientEstimate {
  const tagIds = new Set(target.tagIds)
  const groupIds = new Set(target.groupIds)
  const everyone = tagIds.size === 0 && groupIds.size === 0
  const matching = users.filter(u => {
    if (u.isAnonymous) return false
    if (everyone) return true
    if (u.groupId != null && groupIds.has(u.groupId)) return true
    return (u.tags ?? []).some(t => tagIds.has(t.id))
  })
  return { total: matching.length, withAccount: matching.filter(u => u.hasAccount).length }
}

/**
 * Neue Menge manueller Tag-IDs einer Person nach einer Sammelaktion.
 * Gruppen-Tags werden nie mitgeschickt (vergibt das Backend selbst).
 * Gibt `null` zurück, wenn sich für die Person nichts ändert.
 */
export function computeBulkTagIds(user: AppUser, addIds: string[], removeIds: string[]): string[] | null {
  const current = (user.tags ?? []).filter(t => !isSystemTag(t)).map(t => t.id)
  const next = new Set(current)
  for (const id of addIds) next.add(id)
  for (const id of removeIds) next.delete(id)
  // Gruppen-Tags dürfen nie über add/remove laufen
  const groupIds = new Set((user.tags ?? []).filter(isSystemTag).map(t => t.id))
  const result = [...next].filter(id => !groupIds.has(id))
  const unchanged = result.length === current.length && result.every(id => current.includes(id))
  return unchanged ? null : result
}

/** Freitextsuche über Name und Tag-Namen. */
export function matchesUserSearch(user: AppUser, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  if (user.name.toLowerCase().includes(q)) return true
  return (user.tags ?? []).some(t => t.name.toLowerCase().includes(q))
}
