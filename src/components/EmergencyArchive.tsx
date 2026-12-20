import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchEmergencyArchive } from '../api/emergency'
import type { EmergencyReport } from '../types'

const typeLabel: Record<string, string> = {
  emergency: 'Notfall',
  lost: 'Vermisst',
  unwell: 'Unwohl',
}

/** Abschlusszeit (ISO) bevorzugt, sonst Meldezeit (Sekunden oder Millisekunden). */
function formatArchiveDate(report: EmergencyReport): string {
  const date = report.resolvedAt
    ? new Date(report.resolvedAt)
    : new Date(report.createdAt < 1_000_000_000_000 ? report.createdAt * 1000 : report.createdAt)
  return date.toLocaleString('de-DE')
}

/** Einklappbares Archiv der abgeschlossenen Notfälle. Geladen wird erst beim Öffnen. */
export function EmergencyArchive() {
  const [open, setOpen] = useState(false)

  const { data: reports = [], isLoading, error, refetch } = useQuery({
    queryKey: ['emergency-archive'],
    queryFn: fetchEmergencyArchive,
    enabled: open,
    retry: false,
  })

  const button = 'text-[13px] bg-surface border border-hairline-strong text-body px-3 py-1.5 rounded-pill hover:bg-canvas transition-colors font-medium'

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Archiv</p>
        <button onClick={() => setOpen(o => !o)} aria-expanded={open} className={button}>
          {open ? 'Archiv ausblenden' : 'Archiv anzeigen'}
        </button>
      </div>

      {open && (
        <>
          {isLoading && <p className="text-muted text-[14px]">Lade…</p>}

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[#dc2626] flex items-center justify-between gap-3">
              <span>{error.message || 'Das Archiv konnte nicht geladen werden.'}</span>
              <button onClick={() => refetch()} className="underline underline-offset-2 shrink-0">Erneut versuchen</button>
            </div>
          )}

          {!isLoading && !error && reports.length === 0 && (
            <p className="text-muted text-[14px]">Das Archiv ist leer.</p>
          )}

          {reports.length > 0 && (
            <ul className="space-y-1.5">
              {reports.map(r => (
                <li key={r.id} className="bg-surface border border-hairline rounded-xl px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-body text-[14px]">
                      {typeLabel[r.type] ?? r.type} — {r.reporterName}
                    </span>
                    <span className="text-muted text-[12px]">{formatArchiveDate(r)}</span>
                  </div>
                  {r.groupName && <p className="mt-1 text-muted text-[12px]">{r.groupName}</p>}
                  {r.additionalInfo?.trim() && (
                    <p className="mt-1.5 text-ink text-[13px] whitespace-pre-wrap break-words">{r.additionalInfo}</p>
                  )}
                  {r.resolvedNote && (
                    <p className="mt-1.5 text-muted text-[13px] whitespace-pre-wrap">{r.resolvedNote}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
