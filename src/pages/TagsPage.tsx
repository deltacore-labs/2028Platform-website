import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchTags, createTag, renameTag, deleteTag, describeTagError, type TagAction } from '../api/tags'
import { fetchAllUsers } from '../api/users'
import { isRoleTag, isSystemTag } from '../lib/tagFilter'
import { countUsersPerTag } from '../lib/tagStats'
import type { AppUser, Tag } from '../types'

const personLabel = (n: number) => `${n} ${n === 1 ? 'Person' : 'Personen'}`

export function TagsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data: tags = [], isLoading, error: loadError } = useQuery<Tag[]>({
    queryKey: ['tags'],
    queryFn: fetchTags,
  })
  // Personenzahlen werden clientseitig aus der Nutzerliste berechnet (kein eigener Endpoint nötig).
  const { data: users = [] } = useQuery<AppUser[]>({
    queryKey: ['users'],
    queryFn: fetchAllUsers,
  })
  const counts = countUsersPerTag(users)

  function onFailure(action: TagAction) {
    return (err: unknown) => setError(describeTagError(err, action))
  }

  const createMutation = useMutation({
    mutationFn: (name: string) => createTag(name),
    onSuccess: () => {
      setNewName('')
      setError(null)
      queryClient.invalidateQueries({ queryKey: ['tags'] })
    },
    onError: onFailure('create'),
  })

  const renameMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameTag(id, name),
    onSuccess: () => {
      setEditingId(null)
      setError(null)
      queryClient.invalidateQueries({ queryKey: ['tags'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: onFailure('rename'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTag(id),
    onSuccess: () => {
      setConfirmDeleteId(null)
      setError(null)
      queryClient.invalidateQueries({ queryKey: ['tags'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: onFailure('delete'),
  })

  const trimmedNew = newName.trim()
  const filtered = tags.filter(t => t.name.toLowerCase().includes(search.trim().toLowerCase()))
  const manualCount = tags.filter(t => !isSystemTag(t)).length

  function startEdit(tag: Tag) {
    setConfirmDeleteId(null)
    setEditingId(tag.id)
    setEditName(tag.name)
    setError(null)
  }

  function commitEdit(tag: Tag) {
    const name = editName.trim()
    if (!name || name === tag.name) return setEditingId(null)
    renameMutation.mutate({ id: tag.id, name })
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <div className="mb-8">
        <h2 className="font-display text-[32px] text-ink" style={{ fontWeight: 300, letterSpacing: '-0.32px' }}>
          Tags
        </h2>
        <p className="text-muted text-[13px] mt-0.5 tracking-[0.16px]">
          {tags.length} Tags · {manualCount} selbst angelegt
        </p>
      </div>

      <div className="bg-surface border border-hairline rounded-xl p-6 mb-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)]">
        <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-4">Neuer Tag</p>
        <div className="flex gap-3 flex-wrap">
          <input
            type="text"
            placeholder="Name des neuen Tags"
            value={newName}
            maxLength={100}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && trimmedNew && createMutation.mutate(trimmedNew)}
            className="flex-1 bg-surface text-ink rounded-lg px-4 py-3 border border-hairline-strong text-[15px] focus:outline-none focus:border-ink transition-colors placeholder:text-muted-soft"
          />
          <button
            onClick={() => createMutation.mutate(trimmedNew)}
            disabled={!trimmedNew || createMutation.isPending}
            className="bg-ink-warm hover:bg-ink disabled:opacity-40 text-white text-[15px] font-medium px-5 py-2.5 rounded-pill transition-colors shrink-0"
          >
            {createMutation.isPending ? 'Anlegen…' : 'Anlegen'}
          </button>
        </div>
        <p className="text-muted text-[12px] mt-3">
          Tags ordnen Personen (z. B. „Bus 16“) und dienen als Zielgruppe bei Ankündigungen. Zugewiesen werden sie in
          der Nutzerliste. Gruppen- und Rollen-Tags (Miniteam, Leiter, Malteser) legt das System automatisch an.
        </p>
      </div>

      {(error || loadError) && (
        <div role="alert" className="bg-red-50 border border-red-100 rounded-lg p-3 mb-4 text-[#dc2626] text-[13px]">
          {error ?? `Tags konnten nicht geladen werden: ${(loadError as Error).message}`}
        </div>
      )}

      {tags.length > 5 && (
        <div className="mb-4">
          <input
            type="text"
            placeholder="Tag suchen…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-surface text-ink rounded-lg px-4 py-2.5 border border-hairline-strong text-[14px] focus:outline-none focus:border-ink transition-colors placeholder:text-muted-soft"
          />
        </div>
      )}

      {isLoading && <p className="text-muted text-[15px]">Lade…</p>}

      <div className="space-y-2">
        {filtered.length === 0 && !isLoading && (
          <p className="text-muted text-[15px]">{search ? 'Keine Treffer.' : 'Noch keine Tags vorhanden.'}</p>
        )}
        {filtered.map(tag => {
          const system = isSystemTag(tag)
          const systemLabel = isRoleTag(tag) ? 'Rollen-Tag' : 'Gruppen-Tag'
          const count = counts.get(tag.id) ?? 0
          return (
            <div key={tag.id} data-testid="tag-row" className="bg-surface border border-hairline rounded-xl">
              {editingId === tag.id ? (
                <div className="px-5 py-4 flex gap-2 items-center">
                  <input
                    type="text"
                    aria-label={`Neuer Name für ${tag.name}`}
                    value={editName}
                    maxLength={100}
                    autoFocus
                    onChange={e => setEditName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') commitEdit(tag)
                      if (e.key === 'Escape') setEditingId(null)
                    }}
                    className="flex-1 bg-canvas text-ink rounded-lg px-3 py-2 border border-hairline-strong text-[15px] focus:outline-none focus:border-ink transition-colors"
                  />
                  <button
                    onClick={() => commitEdit(tag)}
                    disabled={!editName.trim() || renameMutation.isPending}
                    className="text-[13px] bg-ink-warm hover:bg-ink disabled:opacity-40 text-white px-3 py-1.5 rounded-pill transition-colors font-medium"
                  >
                    {renameMutation.isPending ? '…' : 'Speichern'}
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="text-[13px] text-muted hover:text-ink transition-colors px-2 py-1.5"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : confirmDeleteId === tag.id ? (
                <div className="px-5 py-4 flex items-center gap-3 flex-wrap">
                  <p className="text-ink text-[14px] flex-1 min-w-[220px]">
                    <span className="font-medium">{tag.name}</span> löschen?{' '}
                    {count > 0 &&
                      `Dem Tag sind noch ${personLabel(count)} zugeordnet. Beim Löschen verlieren sie diesen Tag; bereits versendete Ankündigungen bleiben unverändert.`}
                  </p>
                  <button
                    onClick={() => deleteMutation.mutate(tag.id)}
                    disabled={deleteMutation.isPending}
                    className="text-[13px] bg-red-50 hover:bg-red-100 disabled:opacity-50 text-[#dc2626] border border-red-200 px-3 py-1.5 rounded-pill transition-colors font-medium shrink-0"
                  >
                    {deleteMutation.isPending ? '…' : count > 0 ? 'Trotzdem löschen' : 'Löschen'}
                  </button>
                  <button
                    onClick={() => setConfirmDeleteId(null)}
                    className="text-[13px] text-muted hover:text-ink transition-colors px-2 py-1.5 shrink-0"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : (
                <div className="px-5 py-4 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <span className="text-ink font-medium text-[15px]">{tag.name}</span>
                    {system && (
                      <span
                        title={isRoleTag(tag) ? 'Wird automatisch über die Rolle vergeben' : 'Wird automatisch mit der Gruppe angelegt, umbenannt und gelöscht'}
                        className="ml-2 text-[11px] font-semibold tracking-[0.8px] uppercase px-2 py-0.5 rounded-pill bg-slate-100 text-slate-700"
                      >
                        {systemLabel}
                      </span>
                    )}
                    <span className="text-muted text-[13px] ml-2">·</span>
                    <span className="text-muted text-[13px] ml-1">{personLabel(count)}</span>
                  </div>
                  {!system && (
                    <>
                      <button
                        onClick={() => startEdit(tag)}
                        aria-label={`${tag.name} umbenennen`}
                        className="text-[13px] text-muted hover:text-ink transition-colors px-2 py-1.5"
                      >
                        Umbenennen
                      </button>
                      <button
                        onClick={() => { setEditingId(null); setConfirmDeleteId(tag.id); setError(null) }}
                        aria-label={`${tag.name} löschen`}
                        className="text-[13px] text-muted hover:text-[#dc2626] transition-colors px-2 py-1.5"
                      >
                        Löschen
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
