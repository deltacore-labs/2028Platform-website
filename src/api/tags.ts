import { apiClient } from '../lib/api'
import { computeBulkTagIds } from '../lib/tagStats'
import type { AppUser, Tag } from '../types'

export const fetchTags = () =>
  apiClient
    .get<{ tags: Tag[] }>('/v1/tags')
    .then(r => r.data.tags)

export const createTag = (name: string) =>
  apiClient
    .post<{ tag: Tag }>('/v1/tags', { name })
    .then(r => r.data.tag)

/**
 * Vertrag (Backend-Abhängigkeit): PUT /v1/tags/:id { name } -> { tag }.
 * Gruppen-Tags dürfen nicht umbenannt werden (409), sie folgen dem Gruppennamen.
 */
export const renameTag = (tagId: string, name: string) =>
  apiClient
    .put<{ tag: Tag }>(`/v1/tags/${tagId}`, { name })
    .then(r => r.data.tag)

export const deleteTag = (tagId: string) =>
  apiClient.delete(`/v1/tags/${tagId}`).then(r => r.data)

export const assignTagsToUser = (uid: string, tagIds: string[]) =>
  apiClient.put(`/v1/users/${uid}/tags`, { tag_ids: tagIds }).then(r => r.data)

export type BulkTagResult = {
  updated: number
  unchanged: number
  failed: Array<{ uid: string; error: string }>
}

const BULK_CONCURRENCY = 5

/**
 * Fügt Tags mehreren Personen hinzu bzw. entfernt sie. Das Backend kennt nur
 * "Tags einer Person ersetzen", daher wird je Person die neue manuelle Tag-Menge
 * berechnet und nur bei Änderung geschrieben. Fehler brechen die Aktion nicht ab.
 */
export async function bulkUpdateUserTags(
  users: AppUser[],
  change: { add: string[]; remove: string[] },
): Promise<BulkTagResult> {
  const work = users
    .map(u => ({ uid: u.uid, tagIds: computeBulkTagIds(u, change.add, change.remove) }))
    .filter((w): w is { uid: string; tagIds: string[] } => w.tagIds !== null)

  const result: BulkTagResult = { updated: 0, unchanged: users.length - work.length, failed: [] }

  for (let i = 0; i < work.length; i += BULK_CONCURRENCY) {
    const chunk = work.slice(i, i + BULK_CONCURRENCY)
    const settled = await Promise.allSettled(chunk.map(w => assignTagsToUser(w.uid, w.tagIds)))
    settled.forEach((s, idx) => {
      if (s.status === 'fulfilled') result.updated += 1
      else result.failed.push({ uid: chunk[idx].uid, error: errorMessage(s.reason) })
    })
  }
  return result
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Unbekannter Fehler'
}

export type TagAction = 'create' | 'rename' | 'delete'

/** Verständliche deutsche Fehlermeldung für Tag-Aktionen. */
export function describeTagError(err: unknown, action: TagAction): string {
  if (!(err instanceof Error)) return 'Unbekannter Fehler'
  const status = (err as { status?: number }).status
  if (status === 403) return 'Dafür fehlt die Berechtigung.'
  if (status === 404 && action === 'rename') {
    return 'Umbenennen nicht möglich: Der Tag existiert nicht mehr, oder der Server unterstützt das Umbenennen noch nicht.'
  }
  if (status === 404) return 'Der Tag existiert nicht mehr. Bitte die Seite neu laden.'
  return err.message
}
