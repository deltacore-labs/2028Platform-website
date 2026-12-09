import { apiClient } from '../lib/api'
import { isInviteCode } from '../lib/inviteCode'
import type { Group, GroupMember, JoinRequest } from '../types'

export const fetchGroups = () =>
  apiClient.get<Group[]>('/v1/groups').then(r => r.data)

export const createGroup = (name: string, dioceseId?: string) =>
  apiClient.post<{ id: string; name: string; dioceseId: string; invite_code: string }>('/v1/groups', {
    name,
    ...(dioceseId ? { diocese_id: dioceseId } : {}),
  }).then(r => r.data)

export const updateGroup = (groupId: string, name: string, dioceseId?: string | null) =>
  apiClient.put<{ id: string; name: string; dioceseId: string | null }>(`/v1/groups/${groupId}`, {
    name,
    ...(dioceseId !== undefined ? { diocese_id: dioceseId } : {}),
  }).then(r => r.data)

export const setPrimaryGroupLeader = (groupId: string, leaderId: string) =>
  apiClient.put<{ groupId: string; primaryLeaderId: string; leaderName: string }>(
    `/v1/groups/${groupId}/primary-leader`,
    { leader_id: leaderId },
  ).then(r => r.data)

export const setGroupLeaderRole = (groupId: string, userId: string, assign: boolean) =>
  apiClient.put<{
    groupId: string
    leaderId: string
    role: 'leader' | 'participant'
    primaryLeaderId: string | null
  }>(`/v1/groups/${groupId}/leaders/${userId}`, {
    action: assign ? 'assign' : 'remove',
  }).then(r => r.data)

export const deleteGroup = (groupId: string) =>
  apiClient.delete(`/v1/groups/${groupId}`).then(r => r.data)

export const fetchGroupMembers = (groupId: string) =>
  apiClient.get<GroupMember[]>(`/v1/groups/${groupId}/members`).then(r => r.data)

export const fetchJoinRequests = (groupId: string) =>
  apiClient.get<JoinRequest[]>(`/v1/groups/${groupId}/join-requests`).then(r => r.data)

export const resolveJoinRequest = (
  groupId: string,
  requestId: string,
  action: 'approve' | 'reject',
) =>
  apiClient
    .put(`/v1/groups/${groupId}/join-requests/${requestId}`, { action })
    .then(r => r.data)

// Beitrittscode: genau 6 Ziffern oder null (bestehende Gruppen ohne Code).
function parseInviteCode(code: string | null | undefined): string | null {
  if (code == null) return null
  if (!isInviteCode(code)) throw new Error('Ungültiger Beitrittscode vom Server.')
  return code
}
function failInvalidCode(): never {
  throw new Error('Ungültiger Beitrittscode vom Server.')
}

// Codes nie loggen und nicht in URLs/Analytics schreiben.
export const fetchGroupInviteCode = (groupId: string) =>
  apiClient
    .get<{ invite_code: string | null }>(`/v1/groups/${groupId}/invite-code`)
    .then(r => parseInviteCode(r.data.invite_code))

// Erzeugt oder erneuert den Code; der bisherige Code ist danach ungültig.
export const rotateGroupInviteCode = (groupId: string) =>
  apiClient
    .post<{ invite_code: string }>(`/v1/groups/${groupId}/invite-code`)
    .then(r => parseInviteCode(r.data.invite_code) ?? failInvalidCode())
