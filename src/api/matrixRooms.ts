import { apiClient } from '../lib/api'
import type { MatrixRoom, MatrixRoomKind } from '../types'

/**
 * BACKEND-VERTRAG (noch nicht implementiert; alle Annahmen sind hier isoliert):
 *
 * GET    /v1/matrix/rooms                  -> { rooms: RoomDto[] }  (auch nacktes Array wird akzeptiert)
 * POST   /v1/matrix/rooms                  { name, kind, ref_id }  -> RoomDto
 * PUT    /v1/matrix/rooms/:id              { name }                -> RoomDto
 * DELETE /v1/matrix/rooms/:id
 * PUT    /v1/matrix/rooms/:id/leaders      { leader_uids: string[] } -> RoomDto
 *        Ersetzt die komplette Zuordnung. Das Backend MUSS Nutzende mit anderer Rolle
 *        als `leader` ablehnen (Mini-Team hat keinen Chat-Zugang, Rom-2028-POC#69).
 *
 * RoomDto = { id, name, kind: 'hotel' | 'diocese' | 'group', ref_id: string | null,
 *             matrix_room_id?: string | null, leader_uids: string[] }
 * ref_id: Bistums-ID bei `diocese`, Gruppen-ID bei `group`, null bei `hotel`
 * (Hotels sind noch keine eigene Entität; der Raumname bezeichnet das Hotel).
 */
interface MatrixRoomDto {
  id: string
  name: string
  kind: MatrixRoomKind
  ref_id?: string | null
  matrix_room_id?: string | null
  leader_uids?: string[] | null
}

const toRoom = (d: MatrixRoomDto): MatrixRoom => ({
  id: d.id,
  name: d.name,
  kind: d.kind,
  refId: d.ref_id ?? null,
  matrixRoomId: d.matrix_room_id ?? null,
  leaderUids: d.leader_uids ?? [],
})

const roomPath = (id: string) => `/v1/matrix/rooms/${encodeURIComponent(id)}`

export const fetchMatrixRooms = () =>
  apiClient
    .get<{ rooms?: MatrixRoomDto[] } | MatrixRoomDto[]>('/v1/matrix/rooms')
    .then(r => {
      const list = Array.isArray(r.data) ? r.data : (r.data.rooms ?? [])
      return list.map(toRoom)
    })

export const createMatrixRoom = (payload: { name: string; kind: MatrixRoomKind; refId: string | null }) =>
  apiClient
    .post<MatrixRoomDto>('/v1/matrix/rooms', { name: payload.name, kind: payload.kind, ref_id: payload.refId })
    .then(r => toRoom(r.data))

export const updateMatrixRoom = (id: string, name: string) =>
  apiClient.put<MatrixRoomDto>(roomPath(id), { name }).then(r => toRoom(r.data))

export const deleteMatrixRoom = (id: string) =>
  apiClient.delete(roomPath(id)).then(r => r.data)

export const setMatrixRoomLeaders = (id: string, leaderUids: string[]) =>
  apiClient
    .put<MatrixRoomDto>(`${roomPath(id)}/leaders`, { leader_uids: leaderUids })
    .then(r => toRoom(r.data))

/** True, wenn das Backend die Raumverwaltung (noch) nicht bereitstellt. */
export function isMatrixRoomsUnavailable(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status
  return status === 404 || status === 501
}

export type EnforceRolesResult = { locked: number; failed: string[] }

/** Sperrt alle Matrix-Konten, deren Rolle den Chat nicht nutzen darf (nur Admin; Worker: users.ts). */
export const enforceMatrixRoles = () =>
  apiClient
    .post<{ locked?: number; failed?: string[] }>('/v1/users/matrix/enforce-roles')
    .then((r): EnforceRolesResult => ({ locked: r.data.locked ?? 0, failed: r.data.failed ?? [] }))
