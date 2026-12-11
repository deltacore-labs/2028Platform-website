import { apiClient } from '../lib/api'
import type { AcknowledgmentRecipient, Announcement, AnnouncementPriority, UserRole } from '../types'

export const fetchAnnouncements = (includeArchived = false, includeManaged = false) => {
  const params = new URLSearchParams()
  if (includeArchived) params.set('include_archived', 'true')
  if (includeManaged) params.set('include_managed', 'true')
  const query = params.toString()
  return apiClient
    .get<Announcement[] | { announcements?: Announcement[] | null }>(`/v1/announcements${query ? `?${query}` : ''}`)
    .then(r => {
      // Das Backend liefert ein reines Array; der Objekt-Wrapper bleibt als Fallback erhalten.
      const list = Array.isArray(r.data) ? r.data : (r.data.announcements ?? [])
      return [...list].sort((a, b) => b.createdAt - a.createdAt)
    })
}

export const createAnnouncement = (payload: {
  text: string
  priority: AnnouncementPriority
  targetGroupIds: string[]
  targetRoles: UserRole[]
  targetTagIds?: string[]
  requiresAcknowledgment?: boolean
  acknowledgmentTargetRoles?: UserRole[]
  acknowledgmentTargetGroupIds?: string[]
}) =>
  apiClient
    .post<Announcement>('/v1/announcements', {
      text: payload.text,
      priority: payload.priority,
      target_group_ids: payload.targetGroupIds,
      target_roles: payload.targetRoles,
      ...(payload.targetTagIds !== undefined && {
        target_tag_ids: payload.targetTagIds,
      }),
      ...(payload.requiresAcknowledgment !== undefined && {
        requires_acknowledgment: payload.requiresAcknowledgment,
      }),
      ...(payload.acknowledgmentTargetRoles !== undefined && {
        acknowledgment_target_roles: payload.acknowledgmentTargetRoles,
      }),
      ...(payload.acknowledgmentTargetGroupIds !== undefined && {
        acknowledgment_target_group_ids: payload.acknowledgmentTargetGroupIds,
      }),
    })
    .then(r => r.data)

export const deleteAnnouncement = (id: string) =>
  apiClient.delete(`/v1/announcements/${id}`).then(r => r.data)

export const archiveAnnouncement = (id: string) =>
  apiClient.post(`/v1/announcements/${id}/archive`).then(r => r.data)

export const unarchiveAnnouncement = (id: string) =>
  apiClient.post(`/v1/announcements/${id}/unarchive`).then(r => r.data)

/**
 * GET /v1/announcements/:id/acknowledgments  (Rollen: Ersteller:in, Miniteam, Admin)
 * -> { total, acknowledgedCount, acknowledged: [Entry], pending: [Entry] }
 * Entry: { uid, name, role, groupId, acknowledgedAt? } (acknowledgedAt in Unix-Sekunden, nur bei `acknowledged`).
 * `pending` enthält nur aktuelle Empfänger:innen; `groupName` gibt es nicht, es wird über /v1/groups aufgelöst.
 */
interface AcknowledgmentEntryDto {
  uid: string
  name: string
  role: UserRole
  groupId: string | null
  acknowledgedAt?: number
}

interface AcknowledgmentStatusDto {
  acknowledged?: AcknowledgmentEntryDto[]
  pending?: AcknowledgmentEntryDto[]
}

const toRecipient = (d: AcknowledgmentEntryDto, acknowledgedAt: number | null): AcknowledgmentRecipient => ({
  uid: d.uid,
  name: d.name,
  role: d.role,
  groupId: d.groupId ?? null,
  groupName: null,
  acknowledgedAt,
})

/** Alle angefragten Personen: erst die offenen, dann die, die geantwortet haben. */
export const fetchAnnouncementAcknowledgments = (id: string): Promise<AcknowledgmentRecipient[]> =>
  apiClient
    .get<AcknowledgmentStatusDto>(`/v1/announcements/${encodeURIComponent(id)}/acknowledgments`)
    .then(r => [
      ...(r.data.pending ?? []).map(d => toRecipient(d, null)),
      ...(r.data.acknowledged ?? []).map(d => toRecipient(d, d.acknowledgedAt ?? 0)),
    ])
