import { apiClient } from '../lib/api'
import { isInviteCode } from '../lib/inviteCode'
import { isParentCode } from '../lib/parentCode'
import type { Group, GroupMember } from '../types'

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

// Elterncode: genau 8 Ziffern oder null (für die Gruppe wurde noch keiner erzeugt).
function parseParentCode(code: string | null | undefined): string | null {
  if (code == null) return null
  if (!isParentCode(code)) throw new Error('Ungültiger Elterncode vom Server.')
  return code
}
function failInvalidParentCode(): never {
  throw new Error('Ungültiger Elterncode vom Server.')
}

// Codes nie loggen und nicht in URLs/Analytics schreiben.
export const fetchGroupParentCode = (groupId: string) =>
  apiClient
    .get<{ parent_code: string | null }>(`/v1/groups/${groupId}/parent-code`)
    .then(r => parseParentCode(r.data.parent_code))

// Erzeugt oder erneuert den Code; der bisherige Code ist danach ungültig,
// bereits verknüpfte Eltern bleiben verknüpft.
export const rotateGroupParentCode = (groupId: string) =>
  apiClient
    .post<{ parent_code: string }>(`/v1/groups/${groupId}/parent-code`)
    .then(r => parseParentCode(r.data.parent_code) ?? failInvalidParentCode())

// Erzeugt den Code nur, wenn noch keiner existiert; überschreibt nie einen vorhandenen.
export const createGroupParentCodeIfMissing = (groupId: string) =>
  apiClient
    .post<{ parent_code: string }>(`/v1/groups/${groupId}/parent-code`, null, { params: { ifMissing: 1 } })
    .then(r => parseParentCode(r.data.parent_code) ?? failInvalidParentCode())
