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
 * BACKEND-VERTRAG (noch nicht implementiert, siehe PR):
 * GET /v1/announcements/:id/acknowledgments  (Rollen: Ersteller:in, Miniteam, Admin)
 * -> { recipients: [{ uid, name, role, group_id, group_name, acknowledged_at }] }
 * `recipients` enthält ALLE Personen, von denen eine Rückmeldung angefordert wurde
 * (aus acknowledgmentTargetRoles / acknowledgmentTargetGroupIds aufgelöst);
 * `acknowledged_at` ist Unix-Sekunden oder null, solange noch keine Antwort vorliegt.
 */
interface AcknowledgmentRecipientDto {
  uid: string
  name: string
  role: UserRole
  group_id: string | null
  group_name: string | null
  acknowledged_at: number | null
}

export const fetchAnnouncementAcknowledgments = (id: string): Promise<AcknowledgmentRecipient[]> =>
  apiClient
    .get<{ recipients?: AcknowledgmentRecipientDto[] }>(`/v1/announcements/${encodeURIComponent(id)}/acknowledgments`)
    .then(r =>
      (r.data.recipients ?? []).map(d => ({
        uid: d.uid,
        name: d.name,
        role: d.role,
        groupId: d.group_id ?? null,
        groupName: d.group_name ?? null,
        acknowledgedAt: d.acknowledged_at ?? null,
      })),
    )
