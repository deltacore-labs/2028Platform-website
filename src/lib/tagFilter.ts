import type { AppUser, Tag } from '../types'

/** Ein Gruppen-Tag ist automatisch an eine Gruppe gebunden. */
export function isGroupTag(tag: Pick<Tag, 'groupId'>): boolean {
  return tag.groupId != null
}

/** Ein Rollen-Tag gehört automatisch zu einer Rolle (Miniteam, Leiter, Malteser). */
export function isRoleTag(tag: Pick<Tag, 'role'>): boolean {
  return tag.role != null
}

/** System-Tags (Gruppe oder Rolle) vergibt das Backend selbst; sie sind nicht von Hand änderbar. */
export function isSystemTag(tag: Pick<Tag, 'groupId' | 'role'>): boolean {
  return isGroupTag(tag) || isRoleTag(tag)
}

/** Leere Auswahl: alle Personen. Sonst Personen mit mindestens einem der Tags (ODER). */
export function filterUsersByTags(users: AppUser[], selectedTagIds: string[]): AppUser[] {
  if (selectedTagIds.length === 0) return users
  const selected = new Set(selectedTagIds)
  return users.filter(u => (u.tags ?? []).some(t => selected.has(t.id)))
}
