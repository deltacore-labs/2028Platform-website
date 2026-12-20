import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchAnnouncements, createAnnouncement, deleteAnnouncement, archiveAnnouncement, unarchiveAnnouncement } from '../api/announcements'
import { AcknowledgmentOverview } from '../components/AcknowledgmentOverview'
import { fetchGroups } from '../api/groups'
import { fetchTags } from '../api/tags'
import { fetchAllUsers } from '../api/users'
import { countUsersPerTag, estimateRecipients } from '../lib/tagStats'
import { useAuth } from '../context/AuthContext'
import type { Announcement, AnnouncementPriority, UserRole } from '../types'

const priorityAccent: Record<AnnouncementPriority, string> = {
  info: 'border-l-2 border-sky',
  important: 'border-l-2 border-[#f4c5a8]',
  critical: 'border-l-2 border-[#dc2626]',
}

const priorityBadge: Record<AnnouncementPriority, string> = {
  info: 'bg-surface-strong text-ink-warm',
  important: 'bg-[#fdf0e8] text-[#8a4a1a]',
  critical: 'bg-red-50 text-[#dc2626]',
}

const priorityLabel: Record<AnnouncementPriority, string> = {
  info: 'Info',
  important: 'Wichtig',
  critical: 'Kritisch',
}

const ACK_ROLES: UserRole[] = ['leader', 'miniteam', 'malteser']

const DEFAULT_ACK_ROLES: UserRole[] = ['leader']

const ROLE_LABELS: Partial<Record<UserRole, string>> = {
  leader: 'Leiter',
  miniteam: 'Miniteam',
  malteser: 'Malteser',
}

export function AnnouncementsPage() {
  const { appUser } = useAuth()
  const queryClient = useQueryClient()
  // Vorbelegung aus der Nutzerliste: /announcements?tags=id1,id2
  const [searchParams] = useSearchParams()
  const [prefilledTagIds] = useState(() => (searchParams.get('tags') ?? '').split(',').filter(Boolean))
  const [showForm, setShowForm] = useState(
    () => prefilledTagIds.length > 0 && (appUser?.role === 'miniteam' || appUser?.role === 'admin'),
  )
  const [text, setText] = useState('')
  const [priority, setPriority] = useState<AnnouncementPriority>('info')
  const [targetGroupIds, setTargetGroupIds] = useState<string[]>([])
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(() =>
    appUser?.role === 'miniteam' || appUser?.role === 'admin' ? prefilledTagIds : [],
  )
  const [requiresAck, setRequiresAck] = useState(false)
  const [ackTargetRoles, setAckTargetRoles] = useState<UserRole[]>(DEFAULT_ACK_ROLES)
  const [ackTargetGroupIds, setAckTargetGroupIds] = useState<string[]>([])
  const [filterPriority, setFilterPriority] = useState<AnnouncementPriority | ''>('')
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  const canManage = appUser?.role === 'leader' || appUser?.role === 'miniteam' || appUser?.role === 'admin'

  // Leitende erreichen immer nur ihre eigene Gruppe; Gruppenauswahl nur für Miniteam/Admin.
  const canPickAckGroups = appUser?.role === 'miniteam' || appUser?.role === 'admin'

  const { data: announcements = [], isLoading } = useQuery({
    queryKey: ['announcements', showArchived, canManage],
    queryFn: () => fetchAnnouncements(showArchived, canManage),
  })

  const { data: groups = [] } = useQuery({
    queryKey: ['groups'],
    queryFn: fetchGroups,
    enabled: canPickAckGroups,
  })

  // Leaders target their own group only; tag targeting is for miniteam/admin.
  const canTargetTags = appUser?.role === 'miniteam' || appUser?.role === 'admin'

  const { data: allTags = [] } = useQuery({ queryKey: ['tags'], queryFn: fetchTags, enabled: canTargetTags })

  // Die Empfängerzahl wird clientseitig aus der Nutzerliste (inkl. Tags) geschätzt.
  const { data: users, isLoading: usersLoading, isError: usersFailed } = useQuery({
    queryKey: ['users'],
    queryFn: fetchAllUsers,
    enabled: canTargetTags && showForm,
  })
  const tagCounts = users ? countUsersPerTag(users) : null
  const effectiveTagIds = canTargetTags ? selectedTagIds : []
  const recipients = users
    ? estimateRecipients(users, { tagIds: effectiveTagIds, groupIds: targetGroupIds })
    : null
  const hasTarget = effectiveTagIds.length > 0 || targetGroupIds.length > 0
  const reachesNobody = recipients !== null && hasTarget && recipients.total === 0

  const createMutation = useMutation({
    mutationFn: () =>
      createAnnouncement({
        text,
        priority,
        targetGroupIds,
        targetRoles: [],
        targetTagIds: canTargetTags && selectedTagIds.length > 0 ? selectedTagIds : undefined,
        requiresAcknowledgment: requiresAck ? true : undefined,
        acknowledgmentTargetRoles: requiresAck ? ackTargetRoles : undefined,
        acknowledgmentTargetGroupIds: requiresAck && canPickAckGroups ? ackTargetGroupIds : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      setText('')
      setPriority('info')
      setTargetGroupIds([])
      setSelectedTagIds([])
      setRequiresAck(false)
      setAckTargetRoles(DEFAULT_ACK_ROLES)
      setAckTargetGroupIds([])
      setShowForm(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAnnouncement(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['announcements'] }),
  })

  const archiveMutation = useMutation({
    mutationFn: (a: Announcement) =>
      a.archivedAt ? unarchiveAnnouncement(a.id) : archiveAnnouncement(a.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['announcements'] }),
  })

  function canManageItem(a: Announcement): boolean {
    if (!appUser || !canManage) return false
    if (appUser.role === 'leader') return a.createdBy === appUser.uid
    return true
  }

  function handleDelete(a: Announcement) {
    if (!confirm(`Durchsage wirklich löschen?\n\n"${a.text.slice(0, 80)}"`)) return
    deleteMutation.mutate(a.id)
  }

  const ackAudienceValid = !requiresAck || ackTargetRoles.length > 0 || ackTargetGroupIds.length > 0

  const filtered = announcements.filter(a => {
    if (filterPriority && a.priority !== filterPriority) return false
    if (search && !a.text.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const hasFilter = filterPriority || search

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="font-display text-[32px] text-ink" style={{ fontWeight: 500 }}>
            Ankündigungen
          </h2>
          <p className="text-muted text-[13px] mt-0.5 tracking-[0.16px]">
            {hasFilter ? `${filtered.length} von ${announcements.length} gesamt` : `${announcements.length} gesamt`}
          </p>
        </div>
        <button
          onClick={() => setShowForm(v => !v)}
          className={`px-5 py-2.5 rounded-pill text-[15px] font-medium transition-colors ${
            showForm
              ? 'bg-surface border border-hairline-strong text-ink hover:bg-canvas'
              : 'bg-primary hover:bg-primary-deep text-on-primary'
          }`}
        >
          {showForm ? 'Abbrechen' : '+ Neu'}
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-surface border border-hairline rounded-xl p-6 mb-6 ">
          <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-4">
            Neue Ankündigung
          </p>
          <div className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-body mb-1.5">Text</label>
              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                rows={3}
                className="w-full bg-surface text-ink rounded-lg px-4 py-3 border border-hairline-strong text-[15px] focus:outline-none focus:border-primary transition-colors resize-none placeholder:text-muted-soft"
                placeholder="Ankündigungstext…"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-body mb-1.5">Priorität</label>
              <select
                value={priority}
                onChange={e => setPriority(e.target.value as AnnouncementPriority)}
                className="bg-surface text-ink rounded-lg px-4 py-3 border border-hairline-strong text-[15px] focus:outline-none focus:border-primary transition-colors"
              >
                <option value="info">Info</option>
                <option value="important">Wichtig</option>
                <option value="critical">Kritisch</option>
              </select>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <div className="relative inline-flex items-center">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={requiresAck}
                  onChange={e => setRequiresAck(e.target.checked)}
                />
                <div className="w-10 h-6 bg-hairline-strong peer-focus-visible:ring-2 peer-focus-visible:ring-offset-1 peer-focus-visible:ring-ink rounded-full peer-checked:bg-ink transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-4" />
              </div>
              <span className="text-sm text-ink">Rückmeldung anfordern</span>
            </label>

            {requiresAck && (
              <fieldset className="mt-2 space-y-3">
                <legend className="text-sm font-medium text-ink mb-2">Rückmeldung von</legend>
                <div className="flex flex-wrap gap-2">
                  {ACK_ROLES.map(role => (
                    <label key={role} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        className="rounded"
                        checked={ackTargetRoles.includes(role)}
                        onChange={e =>
                          setAckTargetRoles(prev =>
                            e.target.checked ? [...prev, role] : prev.filter(r => r !== role),
                          )
                        }
                      />
                      <span className="text-sm text-ink">{ROLE_LABELS[role]}</span>
                    </label>
                  ))}
                </div>
                {canPickAckGroups && groups.length > 0 && (
                  <div>
                    <p className="text-[13px] font-medium text-body mb-1.5">
                      Bestimmte Gruppen <span className="text-muted font-normal">(zusätzlich zu den Rollen)</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {groups.map(g => (
                        <label key={g.id} className="flex items-center gap-1.5 text-[14px] text-body cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded"
                            checked={ackTargetGroupIds.includes(g.id)}
                            onChange={e =>
                              setAckTargetGroupIds(prev =>
                                e.target.checked ? [...prev, g.id] : prev.filter(id => id !== g.id),
                              )
                            }
                          />
                          {g.name}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {!ackAudienceValid && (
                  <p className="text-[13px] text-red-700">
                    Bitte mindestens eine Rolle oder Gruppe für die Rückmeldung wählen.
                  </p>
                )}
              </fieldset>
            )}

            {appUser?.role === 'miniteam' && groups.length > 0 && (
              <div>
                <label className="block text-[13px] font-medium text-body mb-2">
                  Zielgruppen <span className="text-muted font-normal">(leer = alle)</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {groups.map(g => (
                    <label key={g.id} className="flex items-center gap-1.5 text-[14px] text-body cursor-pointer">
                      <input
                        type="checkbox"
                        checked={targetGroupIds.includes(g.id)}
                        onChange={e =>
                          setTargetGroupIds(prev =>
                            e.target.checked ? [...prev, g.id] : prev.filter(id => id !== g.id)
                          )
                        }
                        className="rounded"
                      />
                      {g.name}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {canTargetTags && allTags.length > 0 && (
              <div>
                <label className="block text-[13px] font-medium text-body mb-2">
                  Tags <span className="text-muted font-normal">(Personen mit mindestens einem der Tags; leer = alle)</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {allTags.map(tag => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setSelectedTagIds(prev =>
                        prev.includes(tag.id) ? prev.filter(id => id !== tag.id) : [...prev, tag.id]
                      )}
                      className={`rounded-full text-[14px] px-3 py-1 border transition-colors ${
                        selectedTagIds.includes(tag.id)
                          ? 'bg-ink text-canvas border-ink'
                          : 'border-hairline-strong text-muted hover:border-ink hover:text-ink'
                      }`}
                    >
                      {tag.name}
                      {tagCounts && <span className="ml-1.5 text-[12px] opacity-70">{tagCounts.get(tag.id) ?? 0}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {canTargetTags && (
              <div
                data-testid="recipient-preview"
                aria-live="polite"
                className={`rounded-lg border px-4 py-3 text-[13px] ${
                  reachesNobody ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-canvas border-hairline text-body'
                }`}
              >
                {usersFailed ? (
                  <>Empfängerzahl nicht verfügbar (Nutzerliste konnte nicht geladen werden). Die Nachricht kann trotzdem gesendet werden.</>
                ) : usersLoading || !recipients ? (
                  <>Empfängerzahl wird berechnet…</>
                ) : reachesNobody ? (
                  <>Keine Person hat die gewählten Tags bzw. gehört zu den gewählten Gruppen. Die Nachricht würde niemanden erreichen.</>
                ) : (
                  <>
                    <span className="font-medium text-ink">
                      Empfänger: {hasTarget ? '' : 'alle – '}{recipients.total} {recipients.total === 1 ? 'Person' : 'Personen'}
                    </span>{' '}
                    ({recipients.withAccount} mit App-Konto). Schätzung anhand der Nutzerliste; Gäste ohne Konto sind nicht mitgezählt.
                  </>
                )}
              </div>
            )}

            <button
              onClick={() => createMutation.mutate()}
              disabled={!text.trim() || !ackAudienceValid || createMutation.isPending || reachesNobody}
              className="bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary text-[15px] font-medium px-5 py-2.5 rounded-pill transition-colors"
            >
              {createMutation.isPending ? 'Senden…' : 'Senden'}
            </button>
          </div>
        </div>
      )}

      {/* Filter + archive toggle bar */}
      <div className="flex gap-3 flex-wrap mb-4 items-center">
        <input
          type="text"
          placeholder="Text suchen…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-[160px] bg-surface text-ink rounded-lg px-3 py-2.5 border border-hairline-strong text-[14px] focus:outline-none focus:border-primary transition-colors placeholder:text-muted-soft"
        />
        <select
          value={filterPriority}
          onChange={e => setFilterPriority(e.target.value as AnnouncementPriority | '')}
          className="bg-surface text-ink rounded-lg px-3 py-2.5 border border-hairline-strong text-[14px] focus:outline-none focus:border-primary transition-colors"
        >
          <option value="">Alle Prioritäten</option>
          <option value="info">Info</option>
          <option value="important">Wichtig</option>
          <option value="critical">Kritisch</option>
        </select>
        {canManage && (
          <label className="flex items-center gap-2 text-[13px] text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={e => setShowArchived(e.target.checked)}
              className="rounded"
            />
            Archiv
          </label>
        )}
        {hasFilter && (
          <button
            onClick={() => { setSearch(''); setFilterPriority('') }}
            className="text-[13px] text-muted hover:text-ink transition-colors px-3 py-2.5 rounded-lg border border-hairline-strong hover:bg-canvas"
          >
            Zurücksetzen
          </button>
        )}
      </div>

      {isLoading && <p className="text-muted text-[15px]">Lade…</p>}

      {/* List */}
      <div className="space-y-2">
        {filtered.length === 0 && !isLoading && (
          <p className="text-muted text-[15px]">{hasFilter ? 'Keine Treffer.' : 'Noch keine Ankündigungen.'}</p>
        )}
        {filtered.map(a => {
          const isArchived = a.archivedAt !== null
          return (
            <div
              key={a.id}
              className={`bg-surface border border-hairline rounded-xl px-5 py-4 ${isArchived ? 'border-l-2 border-l-gray-300 opacity-50' : priorityAccent[a.priority]}`}
            >
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-[11px] font-semibold tracking-[0.8px] uppercase px-2 py-0.5 rounded-pill ${isArchived ? 'bg-gray-100 text-gray-500' : priorityBadge[a.priority]}`}>
                      {priorityLabel[a.priority]}
                    </span>
                    {canManage && a.requiresAcknowledgment && (
                      <span className="inline-flex items-center gap-1 rounded-pill bg-green-100 text-green-800 text-[11px] font-semibold tracking-[0.8px] uppercase px-2 py-0.5">
                        ✓ {a.acknowledgmentTotal !== undefined
                          ? `${a.acknowledgmentCount ?? 0} von ${a.acknowledgmentTotal} geantwortet`
                          : `${a.acknowledgmentCount ?? 0} Bestätigungen`}
                      </span>
                    )}
                    <span className="text-muted text-[13px]">
                      {new Date(a.createdAt * 1_000).toLocaleString('de-DE')}
                    </span>
                    {isArchived && (
                      <span className="text-[11px] text-gray-400 border border-gray-300 rounded px-1.5 py-0.5 font-medium">
                        Archiviert
                      </span>
                    )}
                  </div>
                  <p className={`text-[15px] leading-relaxed ${isArchived ? 'text-muted line-through' : 'text-ink'}`}>
                    {a.text}
                  </p>
                  {canManageItem(a) && a.requiresAcknowledgment && (
                    <AcknowledgmentOverview announcementId={a.id} />
                  )}
                </div>
                {canManageItem(a) && (
                  <div className="flex gap-1 shrink-0 ml-2 mt-0.5">
                    <button
                      onClick={() => archiveMutation.mutate(a)}
                      disabled={archiveMutation.isPending}
                      title={isArchived ? 'Wiederherstellen' : 'Archivieren'}
                      className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-canvas transition-colors disabled:opacity-40"
                    >
                      {isArchived ? (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8l1 12a2 2 0 002 2h8a2 2 0 002-2L19 8" />
                        </svg>
                      )}
                    </button>
                    <button
                      onClick={() => handleDelete(a)}
                      disabled={deleteMutation.isPending}
                      title="Löschen"
                      className="p-1.5 rounded-lg text-muted hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
