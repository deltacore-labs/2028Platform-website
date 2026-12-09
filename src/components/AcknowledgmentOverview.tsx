import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchAnnouncementAcknowledgments } from '../api/announcements'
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
  if (status === 404 || status === 501) {
    return 'Die Übersicht der Rückmeldungen ist auf dem Server noch nicht verfügbar.'
  }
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
  const { data, isLoading, error } = useQuery({
    queryKey: ['announcement-acknowledgments', announcementId],
    queryFn: () => fetchAnnouncementAcknowledgments(announcementId),
    enabled: open,
  })

  const answered = (data ?? []).filter(r => r.acknowledgedAt !== null)
  const pending = (data ?? []).filter(r => r.acknowledgedAt === null)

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
          {error && <p role="alert" className="text-[13px] text-red-700">{errorMessage(error)}</p>}
          {data && data.length === 0 && (
            <p className="text-[13px] text-muted">Keine Personen für diese Rückmeldung gefunden.</p>
          )}
          {data && data.length > 0 && (
            <>
              <p className="text-[13px] font-medium text-ink">
                {answered.length} von {data.length} haben geantwortet
              </p>
              <RecipientList label="Geantwortet" items={answered} done />
              <RecipientList label="Noch offen" items={pending} done={false} />
            </>
          )}
        </div>
      )}
    </div>
  )
}
