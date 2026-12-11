import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchAnnouncementAcknowledgments } from '../api/announcements'
import { fetchGroups } from '../api/groups'
import type { AcknowledgmentRecipient } from '../types'

const ROLE_LABELS: Record<string, string> = {
  leader: 'Leiter',
  miniteam: 'Miniteam',
  malteser: 'Malteser',
  participant: 'Teilnehmende',
  admin: 'Administration',
}

function errorMessage(error: unknown): string {
  const status = (error as { response?: { status?: number } } | null)?.response?.status
  if (status === 403) return 'Keine Berechtigung, die Rückmeldungen dieser Ankündigung zu sehen.'
  return 'Rückmeldungen konnten nicht geladen werden.'
}

function RecipientList({ label, items, done }: { label: string; items: AcknowledgmentRecipient[]; done: boolean }) {
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-1.5">
        {label} ({items.length})
      </p>
      {items.length === 0 ? (
        <p className="text-[13px] text-muted">Niemand.</p>
      ) : (
        <ul aria-label={label} className="space-y-1">
          {items.map(r => (
            <li key={r.uid} className="flex flex-wrap items-baseline gap-x-2 text-[14px]">
              <span className={done ? 'text-ink' : 'text-body'}>{r.name}</span>
              <span className="text-[12px] text-muted">
                {[ROLE_LABELS[r.role] ?? r.role, r.groupName].filter(Boolean).join(' · ')}
                {done && r.acknowledgedAt !== null && ` · ${new Date(r.acknowledgedAt * 1_000).toLocaleString('de-DE')}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AcknowledgmentOverview({ announcementId }: { announcementId: string }) {
  const [open, setOpen] = useState(false)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['announcement-acknowledgments', announcementId],
    queryFn: () => fetchAnnouncementAcknowledgments(announcementId),
    enabled: open,
  })
  // Der Worker liefert nur die groupId, den Namen lösen wir über die Gruppenliste auf.
  const { data: groups } = useQuery({ queryKey: ['groups'], queryFn: fetchGroups, enabled: open })
  const groupNames = new Map((groups ?? []).map(g => [g.id, g.name]))
  const withGroup = (r: AcknowledgmentRecipient): AcknowledgmentRecipient => ({
    ...r,
    groupName: r.groupName ?? (r.groupId ? (groupNames.get(r.groupId) ?? null) : null),
  })

  const all = (data ?? []).map(withGroup)
  const answered = all.filter(r => r.acknowledgedAt !== null)
  const pending = all.filter(r => r.acknowledgedAt === null)
  const percent = all.length > 0 ? Math.round((answered.length / all.length) * 100) : 0

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        className="text-[13px] text-muted hover:text-ink underline underline-offset-2 transition-colors"
      >
        {open ? 'Rückmeldungen ausblenden' : 'Rückmeldungen anzeigen'}
      </button>
      {open && (
        <div className="mt-3 space-y-3 border-t border-hairline pt-3">
          {isLoading && <p className="text-[13px] text-muted">Lade…</p>}
          {error && (
            <p role="alert" className="text-[13px] text-red-700">
              {errorMessage(error)}{' '}
              <button type="button" onClick={() => refetch()} className="underline underline-offset-2">
                Erneut versuchen
              </button>
            </p>
          )}
          {data && all.length === 0 && (
            <p className="text-[13px] text-muted">Keine Personen für diese Rückmeldung gefunden.</p>
          )}
          {data && all.length > 0 && (
            <>
              <p className="text-[13px] font-medium text-ink">
                {answered.length} von {all.length} haben geantwortet
              </p>
              <div
                role="progressbar"
                aria-label="Anteil der Rückmeldungen"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                className="h-1 rounded-pill bg-hairline overflow-hidden"
              >
                <div
                  className={`h-1 rounded-pill ${answered.length === all.length ? 'bg-green-600' : 'bg-ink'}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
              <RecipientList label="Noch offen" items={pending} done={false} />
              <RecipientList label="Geantwortet" items={answered} done />
            </>
          )}
        </div>
      )}
    </div>
  )
}
