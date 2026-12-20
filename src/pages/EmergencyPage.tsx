import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchEmergencyReports,
  resolveEmergencyReport,
  takeOverEmergencyReport,
} from '../api/emergency'
import { AssigneeChip } from '../components/AssigneeChip'
import { EmergencyArchive } from '../components/EmergencyArchive'
import { ResolveEmergencyDialog } from '../components/ResolveEmergencyDialog'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { toInitials } from '../lib/initials'
import { canTakeOver, canViewDetails, checkCanResolve } from '../lib/emergencyWorkflow'
import type { EmergencyReport } from '../types'

const typeLabel: Record<string, string> = {
  emergency: 'Notfall',
  lost: 'Vermisst',
  unwell: 'Unwohl',
}

const typeIcon: Record<string, string> = {
  emergency: '⚡',
  lost: '◎',
  unwell: '○',
}

function formatReportTimestamp(timestamp: number): string {
  const milliseconds = timestamp < 1_000_000_000_000
    ? timestamp * 1000
    : timestamp
  return new Date(milliseconds).toLocaleString('de-DE')
}

function ReportActions({
  report,
  canResolve,
  takeOverPending,
  onTakeOver,
  onResolve,
}: {
  report: EmergencyReport
  canResolve: boolean
  takeOverPending: boolean
  onTakeOver: () => void
  onResolve: () => void
}) {
  // Abschließen erscheint nur nach dem Übernehmen und nur für den Übernehmer (bzw. Admin).
  // Alle anderen sehen den Button gar nicht.
  if (!canTakeOver(report) && !canResolve) return null
  return (
    <div className="flex max-w-[190px] flex-col items-stretch gap-2 shrink-0">
      {canTakeOver(report) && (
        <button
          onClick={onTakeOver}
          disabled={takeOverPending}
          className="bg-[#fdf6e8] hover:bg-[#fcecd0] text-[#8a5a00] border border-[#f4c5a8] text-[13px] font-medium px-4 py-2 rounded-pill transition-colors disabled:opacity-50"
        >
          Übernehmen
        </button>
      )}
      {canResolve && (
        <button
          onClick={onResolve}
          className="bg-[#f0faf4] hover:bg-[#dcfce7] text-[#16a34a] border border-[#bbf7d0] text-[13px] font-medium px-4 py-2 rounded-pill transition-colors"
        >
          Abschließen
        </button>
      )}
    </div>
  )
}

export function EmergencyPage() {
  const queryClient = useQueryClient()
  const { appUser } = useAuth()
  const [resolvingId, setResolvingId] = useState<string | null>(null)

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['emergency'],
    queryFn: fetchEmergencyReports,
    refetchInterval: 15_000,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['emergency'] })

  const takeOver = useMutation({
    mutationFn: (id: string) => takeOverEmergencyReport(id),
    // Auch bei Fehlern neu laden: ein anderer Nutzer war evtl. schneller.
    onSettled: refresh,
  })

  const resolve = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => resolveEmergencyReport(id, note),
    onSuccess: () => setResolvingId(null),
    onSettled: refresh,
  })

  const closeDialog = () => {
    setResolvingId(null)
    resolve.reset()
  }

  const resolving = reports.find(r => r.id === resolvingId)

  const active = reports.filter(r => r.status !== 'resolved')
  const resolved = reports.filter(r => r.status === 'resolved')

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="font-display text-[32px] text-ink" style={{ fontWeight: 500 }}>
            Notfalldashboard
          </h2>
          <p className="text-muted text-[13px] mt-0.5 tracking-[0.16px]">
            Aktualisiert alle 15 s
          </p>
        </div>
        {active.length > 0 && (
          <span className="bg-red-50 text-[#dc2626] text-[11px] font-semibold tracking-[0.8px] uppercase px-3 py-1 rounded-pill">
            {active.length} offen
          </span>
        )}
      </div>

      {isLoading && <p className="text-muted text-[15px]">Lade…</p>}

      {takeOver.isError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-[#dc2626]">
          {takeOver.error.message}
        </p>
      )}

      {/* No active */}
      {active.length === 0 && !isLoading && (
        <div className="bg-[#f0faf4] border border-[#bbf7d0] rounded-xl px-6 py-5 text-[#16a34a] text-[15px] mb-6 flex items-center gap-3">
          <span className="text-lg">✓</span>
          Keine offenen Notfälle
        </div>
      )}

      {/* Active reports */}
      {active.length > 0 && (
        <section className="mb-8">
          <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-3">
            Aktiv ({active.length})
          </p>
          <div className="space-y-3">
            {active.map(r => {
              const showDetails = canViewDetails(r, appUser)
              return (
              <div
                key={r.id}
                className="bg-surface border border-hairline rounded-xl p-5 "
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[13px]">{typeIcon[r.type] ?? '○'}</span>
                      <span className="text-ink font-medium text-[15px]">
                        {typeLabel[r.type] ?? r.type}
                      </span>
                      <StatusBadge status={r.status} />
                      <AssigneeChip name={r.assignedToName} />
                    </div>
                    <p className="text-body text-[15px]">{r.reporterName}</p>
                    {!showDetails && (
                      <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-muted text-[12px]">
                        {r.status === 'open'
                          ? 'Details (Telefon, Nachricht, Gruppe, Standort) erscheinen nach dem Übernehmen.'
                          : toInitials(r.assignedToName)
                            ? `Wird bearbeitet von ${toInitials(r.assignedToName)}.`
                            : 'Wird bereits bearbeitet.'}
                      </p>
                    )}
                    {showDetails && r.reporterPhone && (
                      <a
                        href={`tel:${r.reporterPhone}`}
                        className="text-primary text-[14px] hover:underline underline-offset-2"
                      >
                        {r.reporterPhone}
                      </a>
                    )}
                    {showDetails && r.additionalInfo?.trim() && (
                      <div className="mt-4 rounded-xl border border-hairline bg-canvas px-3.5 py-3 text-[13px]">
                        <p className="text-muted">Nachricht</p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-ink">{r.additionalInfo}</p>
                      </div>
                    )}
                    {showDetails && (r.groupName || r.groupLeaders.length > 0) && (
                      <div className="mt-4 rounded-xl border border-hairline bg-canvas px-3.5 py-3">
                        {r.groupName && (
                          <div className="flex items-baseline gap-2 text-[13px]">
                            <span className="w-28 shrink-0 text-muted">Gruppe</span>
                            <span className="font-medium text-ink">{r.groupName}</span>
                          </div>
                        )}
                        {r.groupLeaders.map((leader, index) => (
                          <div
                            key={`${leader.name}-${leader.phone ?? index}`}
                            className={`flex items-start gap-2 text-[13px] ${r.groupName || index > 0 ? 'mt-2' : ''}`}
                          >
                            <span className="w-28 shrink-0 text-muted">
                              {index === 0 ? 'Gruppenleitung' : ''}
                            </span>
                            <span className="min-w-0">
                              <span className="font-medium text-ink">{leader.name}</span>
                              {leader.phone ? (
                                <a
                                  href={`tel:${leader.phone}`}
                                  className="ml-2 whitespace-nowrap text-primary hover:underline underline-offset-2"
                                >
                                  {leader.phone}
                                </a>
                              ) : (
                                <span className="ml-2 text-muted">Keine Telefonnummer</span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {showDetails && (r.lat != null && r.lng != null ? (
                      <div className="mt-4 overflow-hidden rounded-xl border border-hairline bg-surface">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3">
                          <span className="text-muted text-[12px] tabular-nums">
                            {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
                          </span>
                          <div className="flex gap-3">
                            <a
                              href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=16/${r.lat}/${r.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary text-[13px] font-medium hover:underline underline-offset-2"
                            >
                              OpenStreetMap öffnen ↗
                            </a>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary text-[13px] font-medium hover:underline underline-offset-2"
                            >
                              Google Maps öffnen ↗
                            </a>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-muted text-[12px]">
                        Kein Standort vom Gerät übertragen
                      </p>
                    ))}
                    <p className="text-muted text-[13px] mt-2">
                      {formatReportTimestamp(r.createdAt)}
                    </p>
                  </div>
                  <ReportActions
                    report={r}
                    canResolve={checkCanResolve(r, appUser).allowed}
                    takeOverPending={takeOver.isPending && takeOver.variables === r.id}
                    onTakeOver={() => takeOver.mutate(r.id)}
                    onResolve={() => {
                      resolve.reset()
                      setResolvingId(r.id)
                    }}
                  />
                </div>
              </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Resolved */}
      {resolved.length > 0 && (
        <section>
          <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-3">
            Erledigt ({resolved.length})
          </p>
          <div className="space-y-1.5">
            {resolved.map(r => (
              <div
                key={r.id}
                className="bg-surface border border-hairline rounded-xl px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-body text-[14px]">
                    {typeIcon[r.type]} {typeLabel[r.type]} — {r.reporterName}
                  </span>
                  <span className="flex items-center gap-2">
                    <AssigneeChip name={r.assignedToName} />
                    <StatusBadge status={r.status} />
                  </span>
                </div>
                {r.resolvedNote && (
                  <p className="mt-1.5 text-muted text-[13px] whitespace-pre-wrap">{r.resolvedNote}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Archiv: wie im Worker nur für Admin und Miniteam */}
      {(appUser?.role === 'admin' || appUser?.role === 'miniteam') && <EmergencyArchive />}

      {resolving && (
        <ResolveEmergencyDialog
          reportLabel={`${typeLabel[resolving.type] ?? resolving.type} – ${resolving.reporterName}`}
          isPending={resolve.isPending}
          error={resolve.isError ? resolve.error.message : null}
          onCancel={closeDialog}
          onConfirm={note => resolve.mutate({ id: resolving.id, note })}
        />
      )}
    </div>
  )
}
