import { apiClient } from '../lib/api'
import type { Announcement, AnnouncementPriority, UserRole } from '../types'

export const fetchAnnouncements = (includeArchived = false, includeManaged = false) => {
  const params = new URLSearchParams()
  if (includeArchived) params.set('include_archived', 'true')
  if (includeManaged) params.set('include_managed', 'true')
  const query = params.toString()
  return apiClient
    .get<{ announcements: Announcement[] }>(`/v1/announcements${query ? `?${query}` : ''}`)
    .then(r => [...(r.data.announcements ?? [])].sort((a, b) => b.createdAt - a.createdAt))
}

export const createAnnouncement = (payload: {
  text: string
  priority: AnnouncementPriority
  targetGroupIds: string[]
  targetRoles: UserRole[]
  targetTagIds?: string[]
  requiresAcknowledgment?: boolean
  acknowledgmentTargetRoles?: UserRole[]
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
    })
    .then(r => r.data)

export const deleteAnnouncement = (id: string) =>
  apiClient.delete(`/v1/announcements/${id}`).then(r => r.data)

export const archiveAnnouncement = (id: string) =>
  apiClient.post(`/v1/announcements/${id}/archive`).then(r => r.data)

export const unarchiveAnnouncement = (id: string) =>
  apiClient.post(`/v1/announcements/${id}/unarchive`).then(r => r.data)
