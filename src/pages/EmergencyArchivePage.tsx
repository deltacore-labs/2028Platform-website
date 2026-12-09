import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { fetchArchivedEmergencyReports } from '../api/emergency'
import { AssigneeChip } from '../components/AssigneeChip'
import {
  EMERGENCY_TYPE_LABEL,
  filterArchive,
  reportTimestampMs,
  type ArchiveFilter,
} from '../lib/emergencyArchive'

const EMPTY_FILTER: ArchiveFilter = { query: '', type: 'all', from: '', to: '' }

const fieldClass =
  'rounded-xl border border-hairline bg-surface px-3 py-2 text-[14px] text-ink outline-none focus:border-hairline-strong'
const labelClass = 'mb-1 block text-[11px] font-semibold uppercase tracking-[0.8px] text-muted'

export function EmergencyArchivePage() {
  const [filter, setFilter] = useState<ArchiveFilter>(EMPTY_FILTER)

  const { data: archived = [], isLoading, error } = useQuery({
    // Unterhalb von ['emergency'], damit Änderungen am Dashboard das Archiv mit aktualisieren.
    queryKey: ['emergency', 'archive'],
    queryFn: fetchArchivedEmergencyReports,
  })

  const visible = useMemo(() => filterArchive(archived, filter), [archived, filter])
  const hasFilter = JSON.stringify(filter) !== JSON.stringify(EMPTY_FILTER)

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <div className="mb-8">
        <Link
          to="/admin/emergency"
          className="text-ink-warm text-[13px] font-medium hover:underline underline-offset-2"
        >
          ← Notfalldashboard
        </Link>
        <h2
          className="font-display text-[32px] text-ink mt-2"
          style={{ fontWeight: 300, letterSpacing: '-0.32px' }}
        >
          Notfall-Archiv
        </h2>
        <p className="text-muted text-[13px] mt-0.5 tracking-[0.16px]">Abgeschlossene Notfälle</p>
      </div>

      {isLoading && <p className="text-muted text-[15px]">Lade…</p>}

      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-[#dc2626]">
          {error.message}
        </p>
      )}

      {!isLoading && !error && archived.length === 0 && (
        <p className="rounded-xl border border-hairline bg-surface px-6 py-5 text-[15px] text-muted">
          Noch keine abgeschlossenen Notfälle.
        </p>
      )}

      {archived.length > 0 && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-[1fr_auto_auto_auto]">
            <div className="col-span-2 md:col-span-1">
              <label className={labelClass} htmlFor="archive-search">Suche</label>
              <input
                id="archive-search"
                type="search"
                aria-label="Archiv durchsuchen"
                placeholder="Kürzel, Notiz, Melder, Gruppe …"
                value={filter.query}
                onChange={event => setFilter(f => ({ ...f, query: event.target.value }))}
                className={`${fieldClass} w-full`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="archive-type">Typ</label>
              <select
                id="archive-type"
                value={filter.type}
                onChange={event => setFilter(f => ({ ...f, type: event.target.value as ArchiveFilter['type'] }))}
                className={`${fieldClass} w-full`}
              >
                <option value="all">Alle</option>
                {Object.entries(EMERGENCY_TYPE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="archive-from">Von</label>
              <input
                id="archive-from"
                type="date"
                value={filter.from}
                max={filter.to || undefined}
                onChange={event => setFilter(f => ({ ...f, from: event.target.value }))}
                className={`${fieldClass} w-full`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="archive-to">Bis</label>
              <input
                id="archive-to"
                type="date"
                value={filter.to}
                min={filter.from || undefined}
                onChange={event => setFilter(f => ({ ...f, to: event.target.value }))}
                className={`${fieldClass} w-full`}
              />
            </div>
          </div>

          <div className="mb-3 flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">
              {visible.length} von {archived.length} Einträgen
            </p>
            {hasFilter && (
              <button
                type="button"
                onClick={() => setFilter(EMPTY_FILTER)}
                className="text-ink-warm text-[13px] font-medium hover:underline underline-offset-2"
              >
                Filter zurücksetzen
              </button>
            )}
          </div>

          {visible.length === 0 ? (
            <p className="rounded-xl border border-hairline bg-surface px-6 py-5 text-[15px] text-muted">
              Keine Treffer für diese Filter.
            </p>
          ) : (
            <ul className="space-y-3">
              {visible.map(r => (
                <li
                  key={r.id}
                  className="bg-surface border border-hairline rounded-xl p-5 shadow-[0_4px_16px_rgba(0,0,0,0.04)]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-ink font-medium text-[15px]">
                      {EMERGENCY_TYPE_LABEL[r.type] ?? r.type}
                    </span>
                    <AssigneeChip name={r.assignedToName} />
                    <span className="ml-auto text-muted text-[13px]">
                      {new Date(reportTimestampMs(r.createdAt)).toLocaleString('de-DE')}
                    </span>
                  </div>
                  <p className="mt-1 text-body text-[14px]">
                    Meldung von {r.reporterName}
                    {r.groupName ? ` · ${r.groupName}` : ''}
                  </p>
                  <div className="mt-3 rounded-xl border border-hairline bg-[#fafaf9] px-3.5 py-3">
                    <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">
                      Was wurde gemacht?
                    </p>
                    {r.resolvedNote ? (
                      <p className="mt-1 whitespace-pre-wrap text-[14px] text-ink">{r.resolvedNote}</p>
                    ) : (
                      <p className="mt-1 text-[14px] text-muted">Keine Abschlussnotiz hinterlegt.</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
