import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('../lib/api', () => ({
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
    put: (...a: unknown[]) => put(...a),
    delete: (...a: unknown[]) => del(...a),
  },
}))

import {
  createMatrixRoom,
  deleteMatrixRoom,
  enforceMatrixRoles,
  fetchMatrixRooms,
  isMatrixRoomsUnavailable,
  setMatrixRoomLeaders,
  updateMatrixRoom,
} from './matrixRooms'

const dto = (over = {}) => ({ id: 'r1', name: 'Hotel Roma', kind: 'hotel', ref_id: null, leader_uids: ['u1'], ...over })

describe('matrixRooms API', () => {
  beforeEach(() => {
    for (const m of [get, post, put, del]) m.mockReset()
  })

  it('lädt Räume aus { rooms } und mappt snake_case', async () => {
    get.mockResolvedValue({ data: { rooms: [dto(), dto({ id: 'r2', kind: 'group', ref_id: 'g1', matrix_room_id: '!abc:server', leader_uids: undefined })] } })
    const rooms = await fetchMatrixRooms()
    expect(get).toHaveBeenCalledWith('/v1/matrix/rooms')
    expect(rooms).toEqual([
      { id: 'r1', name: 'Hotel Roma', kind: 'hotel', refId: null, matrixRoomId: null, leaderUids: ['u1'] },
      { id: 'r2', name: 'Hotel Roma', kind: 'group', refId: 'g1', matrixRoomId: '!abc:server', leaderUids: [] },
    ])
  })

  it('akzeptiert auch ein nacktes Array und liefert [] bei fehlender Liste', async () => {
    get.mockResolvedValue({ data: [dto()] })
    expect(await fetchMatrixRooms()).toHaveLength(1)
    get.mockResolvedValue({ data: {} })
    expect(await fetchMatrixRooms()).toEqual([])
  })

  it('legt Räume mit ref_id an', async () => {
    post.mockResolvedValue({ data: dto({ kind: 'diocese', ref_id: 'd1' }) })
    const room = await createMatrixRoom({ name: 'Bistum A', kind: 'diocese', refId: 'd1' })
    expect(post).toHaveBeenCalledWith('/v1/matrix/rooms', { name: 'Bistum A', kind: 'diocese', ref_id: 'd1' })
    expect(room.refId).toBe('d1')
  })

  it('benennt Räume um, löscht sie und setzt die Leiter-Zuordnung', async () => {
    put.mockResolvedValue({ data: dto() })
    del.mockResolvedValue({ data: {} })
    await updateMatrixRoom('r 1', 'Neu')
    expect(put).toHaveBeenLastCalledWith('/v1/matrix/rooms/r%201', { name: 'Neu' })
    await setMatrixRoomLeaders('r1', ['u1', 'u2'])
    expect(put).toHaveBeenLastCalledWith('/v1/matrix/rooms/r1/leaders', { leader_uids: ['u1', 'u2'] })
    await deleteMatrixRoom('r1')
    expect(del).toHaveBeenCalledWith('/v1/matrix/rooms/r1')
  })

  it('erkennt „nicht verfügbar“ an 404/501', () => {
    expect(isMatrixRoomsUnavailable({ response: { status: 404 } })).toBe(true)
    expect(isMatrixRoomsUnavailable({ response: { status: 501 } })).toBe(true)
    expect(isMatrixRoomsUnavailable({ response: { status: 500 } })).toBe(false)
    expect(isMatrixRoomsUnavailable(new Error('x'))).toBe(false)
    expect(isMatrixRoomsUnavailable(null)).toBe(false)
  })

  it('setzt die Rollen per POST durch und liefert gesperrte und fehlgeschlagene Konten', async () => {
    post.mockResolvedValue({ data: { locked: 2, failed: ['u9'] } })
    await expect(enforceMatrixRoles()).resolves.toEqual({ locked: 2, failed: ['u9'] })
    expect(post).toHaveBeenCalledWith('/v1/users/matrix/enforce-roles')
  })

  it('behandelt ein fehlendes failed-Feld als leere Liste', async () => {
    post.mockResolvedValue({ data: { locked: 0 } })
    await expect(enforceMatrixRoles()).resolves.toEqual({ locked: 0, failed: [] })
  })
})
