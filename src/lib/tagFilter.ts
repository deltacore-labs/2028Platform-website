import type { AppUser, Tag } from '../types'

/** Ein Gruppen-Tag ist automatisch an eine Gruppe gebunden. */
export function isGroupTag(tag: Pick<Tag, 'groupId'>): boolean {
  return tag.groupId != null
}

/** Leere Auswahl: alle Personen. Sonst Personen mit mindestens einem der Tags (ODER). */
export function filterUsersByTags(users: AppUser[], selectedTagIds: string[]): AppUser[] {
  if (selectedTagIds.length === 0) return users
  const selected = new Set(selectedTagIds)
  return users.filter(u => (u.tags ?? []).some(t => selected.has(t.id)))
}
