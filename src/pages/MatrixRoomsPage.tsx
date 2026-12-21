import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  createMatrixRoom,
  deleteMatrixRoom,
  enforceMatrixRoles,
  fetchMatrixRooms,
  isMatrixRoomsUnavailable,
  setMatrixRoomLeaders,
} from '../api/matrixRooms'
import { fetchAllUsers } from '../api/users'
import { fetchGroups } from '../api/groups'
import { fetchDioceses } from '../api/dioceses'
import { useAuth } from '../context/AuthContext'
import { friendlyApiError } from '../lib/apiError'
import { EnforceMatrixRolesDialog } from '../components/EnforceMatrixRolesDialog'
import type { AppUser, Diocese, Group, MatrixRoom, MatrixRoomKind } from '../types'

const KINDS: MatrixRoomKind[] = ['hotel', 'diocese', 'group']

const KIND_LABELS: Record<MatrixRoomKind, string> = {
  hotel: 'Hotel',
  diocese: 'Bistum',
  group: 'Gruppe',
}

const inputClass =
  'bg-surface text-ink rounded-lg px-4 py-3 border border-hairline-strong text-[15px] focus:outline-none focus:border-primary transition-colors placeholder:text-muted-soft'

interface AssignmentProps {
  room: MatrixRoom
  users: AppUser[]
  saving: boolean
  error: string | null
  onSave: (leaderUids: string[]) => void
  onCancel: () => void
}

function LeaderAssignment({ room, users, saving, error, onSave, onCancel }: AssignmentProps) {
  // Nur die Leiter-Rolle hat Zugang zum Matrix-Chat (Mini-Team nicht).
  const leaders = useMemo(
    () => users.filter(u => u.role === 'leader').sort((a, b) => a.name.localeCompare(b.name, 'de')),
    [users],
  )
  const leaderIds = useMemo(() => new Set(leaders.map(l => l.uid)), [leaders])
  const [draft, setDraft] = useState<string[]>(room.leaderUids)
  const [search, setSearch] = useState('')

  const staleUids = draft.filter(uid => !leaderIds.has(uid))
  const query = search.trim().toLowerCase()
  const visibleLeaders = leaders.filter(l => !query || l.name.toLowerCase().includes(query))

  const toggle = (uid: string, checked: boolean) =>
    setDraft(prev => (checked ? [...prev, uid] : prev.filter(id => id !== uid)))

  // Vorschlag: alle Leiter der Gruppe bzw. des Bistums, zusätzlich zur bestehenden Auswahl.
  const suggestion =
    room.kind === 'group'
      ? { label: 'Leiter der Gruppe übernehmen', uids: leaders.filter(l => l.groupId === room.refId).map(l => l.uid) }
      : room.kind === 'diocese'
        ? { label: 'Leiter des Bistums übernehmen', uids: leaders.filter(l => l.dioceseId === room.refId).map(l => l.uid) }
        : null

  return (
    <fieldset className="mt-4 border-t border-hairline pt-4">
      <legend className="sr-only">Leiter von {room.name}</legend>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Leiter suchen…"
          aria-label="Leiter suchen"
          className={`${inputClass} flex-1 min-w-[160px] !py-2 !text-[14px]`}
        />
        {suggestion && (
          <button
            type="button"
            onClick={() => setDraft(prev => [...new Set([...prev, ...suggestion.uids])])}
            className="text-[13px] text-body hover:text-ink px-3 py-2 rounded-lg border border-hairline-strong hover:bg-canvas transition-colors"
          >
            {suggestion.label}
          </button>
        )}
      </div>

      {staleUids.length > 0 && (
        <ul className="mb-3 space-y-1">
          {staleUids.map(uid => {
            const name = users.find(u => u.uid === uid)?.name ?? uid
            return (
              <li key={uid} className="text-[13px] text-[#8a4a1a] bg-[#fdf0e8] rounded-lg px-3 py-2">
                {`${name} (kein Leiter mehr – wird beim Speichern entfernt)`}
              </li>
            )
          })}
        </ul>
      )}

      <div className="grid gap-1 sm:grid-cols-2 max-h-72 overflow-auto">
        {visibleLeaders.map(l => (
          <label key={l.uid} className="flex items-center gap-2 text-[14px] text-body cursor-pointer py-1">
            <input
              type="checkbox"
              className="rounded"
              checked={draft.includes(l.uid)}
              onChange={e => toggle(l.uid, e.target.checked)}
            />
            <span className="text-ink">{l.name}</span>
            {!l.matrixUserId && <span className="text-[12px] text-muted">kein Matrix-Konto</span>}
          </label>
        ))}
        {visibleLeaders.length === 0 && <p className="text-[13px] text-muted">Keine Leiter gefunden.</p>}
      </div>

      {error && <p role="alert" className="mt-3 text-[13px] text-red-700">{error}</p>}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => onSave(draft.filter(uid => leaderIds.has(uid)))}
          disabled={saving}
          className="bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary text-[14px] font-medium px-4 py-2 rounded-pill transition-colors"
        >
          {saving ? 'Speichern…' : 'Zuordnung speichern'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-[14px] text-muted hover:text-ink px-4 py-2 rounded-pill border border-hairline-strong hover:bg-canvas transition-colors"
        >
          Abbrechen
        </button>
      </div>
    </fieldset>
  )
}

function roomContext(room: MatrixRoom, groups: Group[], dioceses: Diocese[]): string | null {
  if (room.kind === 'group') return groups.find(g => g.id === room.refId)?.name ?? null
  if (room.kind === 'diocese') return dioceses.find(d => d.id === room.refId)?.name ?? null
  return null
}

export function MatrixRoomsPage() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [newKind, setNewKind] = useState<MatrixRoomKind>('hotel')
  const [newRefId, setNewRefId] = useState('')
  const [newName, setNewName] = useState('')
  const [nameTouched, setNameTouched] = useState(false)
  const [search, setSearch] = useState('')
  const [filterKind, setFilterKind] = useState<MatrixRoomKind | ''>('')
  const [assigningId, setAssigningId] = useState<string | null>(null)

  const roomsQuery = useQuery({ queryKey: ['matrix-rooms'], queryFn: fetchMatrixRooms })
  const rooms = roomsQuery.data ?? []
  const unavailable = isMatrixRoomsUnavailable(roomsQuery.error)

  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: fetchAllUsers })
  const { data: groups = [] } = useQuery({ queryKey: ['groups'], queryFn: fetchGroups })
  const { data: dioceses = [] } = useQuery({ queryKey: ['dioceses'], queryFn: fetchDioceses })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['matrix-rooms'] })

  const createMutation = useMutation({
    mutationFn: () =>
      createMatrixRoom({ name: newName.trim(), kind: newKind, refId: newKind === 'hotel' ? null : newRefId }),
    onSuccess: () => {
      invalidate()
      setNewName('')
      setNewRefId('')
      setNewKind('hotel')
      setNameTouched(false)
      setShowForm(false)
    },
  })

  const leadersMutation = useMutation({
    mutationFn: ({ id, uids }: { id: string; uids: string[] }) => setMatrixRoomLeaders(id, uids),
    onSuccess: () => {
      invalidate()
      setAssigningId(null)
    },
  })

  const { appUser } = useAuth()
  const isAdmin = appUser?.role === 'admin'
  const [showEnforce, setShowEnforce] = useState(false)
  const enforceMutation = useMutation({ mutationFn: enforceMatrixRoles })
  const enforceError = enforceMutation.error
    ? (enforceMutation.error as { response?: { status?: number } }).response?.status === 503
      ? 'Matrix-Administration ist auf dem Server nicht konfiguriert.'
      : friendlyApiError(enforceMutation.error, 'Die Rollen konnten nicht durchgesetzt werden.')
    : null
  function closeEnforce() {
    enforceMutation.reset()
    setShowEnforce(false)
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteMatrixRoom(id),
    onSuccess: (_, id) => {
      invalidate()
      if (assigningId === id) setAssigningId(null)
    },
  })

  function changeKind(kind: MatrixRoomKind) {
    setNewKind(kind)
    setNewRefId('')
    if (!nameTouched) setNewName('')
  }

  function changeRef(refId: string) {
    setNewRefId(refId)
    if (nameTouched && newName.trim()) return
    const options: { id: string; name: string }[] = newKind === 'group' ? groups : dioceses
    setNewName(options.find(o => o.id === refId)?.name ?? '')
  }

  function handleDelete(room: MatrixRoom) {
    if (!confirm(`Raum „${room.name}“ wirklich löschen?`)) return
    deleteMutation.mutate(room.id)
  }

  const needle = search.trim().toLowerCase()
  const filtered = rooms.filter(r => {
    if (filterKind && r.kind !== filterKind) return false
    if (needle && !r.name.toLowerCase().includes(needle)) return false
    return true
  })
  const hasFilter = Boolean(needle || filterKind)
  const canCreate = newName.trim() !== '' && (newKind === 'hotel' || newRefId !== '') && !createMutation.isPending

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="font-display text-[32px] text-ink" style={{ fontWeight: 500 }}>
            Matrix-Räume
          </h2>
          <p className="text-muted text-[13px] mt-0.5 tracking-[0.16px]">
            Chat-Räume für Leiter nach Hotel, Bistum und Gruppe
            {!roomsQuery.isLoading && !roomsQuery.error && ` · ${rooms.length} gesamt`}
          </p>
        </div>
        <div className="flex items-center gap-2">
        {isAdmin && (
          <button
            onClick={() => setShowEnforce(true)}
            className="px-4 py-2.5 rounded-pill text-[15px] font-medium bg-surface border border-hairline-strong text-ink hover:bg-canvas transition-colors"
          >
            Rollen durchsetzen
          </button>
        )}
        {!unavailable && !roomsQuery.error && (
          <button
            onClick={() => setShowForm(v => !v)}
            className={`px-5 py-2.5 rounded-pill text-[15px] font-medium transition-colors ${
              showForm
                ? 'bg-surface border border-hairline-strong text-ink hover:bg-canvas'
                : 'bg-primary hover:bg-primary-deep text-on-primary'
            }`}
          >
            {showForm ? 'Abbrechen' : '+ Neuer Raum'}
          </button>
        )}
        </div>
      </div>

      {showEnforce && (
        <EnforceMatrixRolesDialog
          isPending={enforceMutation.isPending}
          result={enforceMutation.data ?? null}
          error={enforceError}
          onCancel={closeEnforce}
          onConfirm={() => enforceMutation.mutate()}
          onClose={closeEnforce}
        />
      )}

      <p className="text-[13px] text-muted bg-surface border border-hairline rounded-xl px-4 py-3 mb-6">
        Nur Leiter erhalten Zugang zum Matrix-Chat. Das Miniteam kann nicht zugeordnet werden.
      </p>

      {roomsQuery.error && (
        <p role="alert" className="text-[15px] text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          {unavailable
            ? 'Die Verwaltung der Matrix-Räume ist auf dem Server noch nicht verfügbar.'
            : 'Räume konnten nicht geladen werden.'}
        </p>
      )}

      {showForm && !roomsQuery.error && (
        <div className="bg-surface border border-hairline rounded-xl p-6 mb-6 ">
          <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-4">Neuer Raum</p>
          <div className="space-y-4">
            <div>
              <label htmlFor="room-kind" className="block text-[13px] font-medium text-body mb-1.5">Art</label>
              <select id="room-kind" value={newKind} onChange={e => changeKind(e.target.value as MatrixRoomKind)} className={inputClass}>
                {KINDS.map(k => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
              </select>
            </div>
            {newKind === 'group' && (
              <div>
                <label htmlFor="room-ref-group" className="block text-[13px] font-medium text-body mb-1.5">Gruppe</label>
                <select id="room-ref-group" value={newRefId} onChange={e => changeRef(e.target.value)} className={inputClass}>
                  <option value="">Bitte wählen…</option>
                  {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
            )}
            {newKind === 'diocese' && (
              <div>
                <label htmlFor="room-ref-diocese" className="block text-[13px] font-medium text-body mb-1.5">Bistum</label>
                <select id="room-ref-diocese" value={newRefId} onChange={e => changeRef(e.target.value)} className={inputClass}>
                  <option value="">Bitte wählen…</option>
                  {dioceses.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="room-name" className="block text-[13px] font-medium text-body mb-1.5">Name</label>
              <input
                id="room-name"
                type="text"
                value={newName}
                onChange={e => { setNewName(e.target.value); setNameTouched(true) }}
                placeholder={newKind === 'hotel' ? 'Name des Hotels' : 'Raumname'}
                className={`${inputClass} w-full`}
              />
            </div>
            {createMutation.isError && (
              <p role="alert" className="text-[13px] text-red-700">
                {isMatrixRoomsUnavailable(createMutation.error)
                  ? 'Die Verwaltung der Matrix-Räume ist auf dem Server noch nicht verfügbar.'
                  : 'Raum konnte nicht angelegt werden.'}
              </p>
            )}
            <button
              onClick={() => createMutation.mutate()}
              disabled={!canCreate}
              className="bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary text-[15px] font-medium px-5 py-2.5 rounded-pill transition-colors"
            >
              {createMutation.isPending ? 'Anlegen…' : 'Raum anlegen'}
            </button>
          </div>
        </div>
      )}

      {!roomsQuery.error && (
        <div className="flex gap-3 flex-wrap mb-4 items-center">
          <input
            type="text"
            placeholder="Räume suchen…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 min-w-[160px] bg-surface text-ink rounded-lg px-3 py-2.5 border border-hairline-strong text-[14px] focus:outline-none focus:border-primary transition-colors placeholder:text-muted-soft"
          />
          <select
            value={filterKind}
            onChange={e => setFilterKind(e.target.value as MatrixRoomKind | '')}
            aria-label="Art filtern"
            className="bg-surface text-ink rounded-lg px-3 py-2.5 border border-hairline-strong text-[14px] focus:outline-none focus:border-primary transition-colors"
          >
            <option value="">Alle Arten</option>
            {KINDS.map(k => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
          </select>
        </div>
      )}

      {roomsQuery.isLoading && <p className="text-muted text-[15px]">Lade…</p>}

      {!roomsQuery.isLoading && !roomsQuery.error && filtered.length === 0 && (
        <p className="text-muted text-[15px]">{hasFilter ? 'Keine Treffer.' : 'Noch keine Räume.'}</p>
      )}

      <div className="space-y-6">
        {KINDS.map(kind => {
          const items = filtered.filter(r => r.kind === kind)
          if (items.length === 0) return null
          return (
            <section key={kind} aria-label={KIND_LABELS[kind]}>
              <h3 className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-2">
                {KIND_LABELS[kind]} ({items.length})
              </h3>
              <div className="space-y-2">
                {items.map(r => {
                  const context = roomContext(r, groups, dioceses)
                  const assigning = assigningId === r.id
                  return (
                    <div key={r.id} className="bg-surface border border-hairline rounded-xl px-5 py-4">
                      <div className="flex items-start gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-[15px] text-ink font-medium truncate">{r.name}</p>
                          <p className="text-[13px] text-muted">
                            {r.leaderUids.length === 1 ? '1 Leiter' : `${r.leaderUids.length} Leiter`}
                            {context && context !== r.name && ` · ${context}`}
                          </p>
                          {!r.matrixRoomId && (
                            <p className="text-[12px] text-[#8a4a1a] mt-0.5">
                              Noch nicht auf dem Matrix-Server angelegt – wird beim nächsten Speichern der Zuordnung erneut versucht.
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={() => setAssigningId(assigning ? null : r.id)}
                            aria-label={`Leiter zuordnen: ${r.name}`}
                            aria-expanded={assigning}
                            className="text-[13px] text-body hover:text-ink px-3 py-1.5 rounded-lg border border-hairline-strong hover:bg-canvas transition-colors"
                          >
                            Leiter zuordnen
                          </button>
                          <button
                            onClick={() => handleDelete(r)}
                            disabled={deleteMutation.isPending}
                            aria-label={`Raum löschen: ${r.name}`}
                            title="Löschen"
                            className="p-1.5 rounded-lg text-muted hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      {assigning && (
                        <LeaderAssignment
                          key={r.id}
                          room={r}
                          users={users}
                          saving={leadersMutation.isPending}
                          error={
                            leadersMutation.isError
                              ? isMatrixRoomsUnavailable(leadersMutation.error)
                                ? 'Die Zuordnung ist auf dem Server noch nicht verfügbar.'
                                : 'Zuordnung konnte nicht gespeichert werden.'
                              : null
                          }
                          onSave={uids => leadersMutation.mutate({ id: r.id, uids })}
                          onCancel={() => setAssigningId(null)}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
