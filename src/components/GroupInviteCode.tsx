import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchGroupInviteCode, rotateGroupInviteCode } from '../api/groups'
import { formatInviteCode, inviteCodeShareText, inviteLink } from '../lib/inviteCode'
import { copyLabel, useShareText } from '../lib/useShareText'
import { useQrDataUrl } from '../lib/useQrDataUrl'

// QR-Inhalt des Beitrittscodes = nur die 6 Ziffern ohne Leerzeichen.
// Hinweis: Beitrittscodes und Beitrittslinks sind Zugangsdaten. Sie werden hier bewusst nie geloggt,
// nicht in URLs geschrieben und nicht an Analytics gesendet.

export const inviteCodeQueryKey = (groupId: string) => ['group-invite-code', groupId] as const


function friendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : ''
  if (message === 'Forbidden') return 'Dafür fehlt die Berechtigung.'
  return message || 'Der Beitrittscode konnte nicht geladen werden.'
}

function PrintSheet({ groupName, code, qr, onDone }: {
  groupName: string
  code: string
  qr: string
  onDone: () => void
}) {
  useEffect(() => {
    document.body.classList.add('printing-invite')
    const finish = () => onDone()
    window.addEventListener('afterprint', finish)
    // Eine Frame warten, damit das Portal gerendert ist.
    const timer = window.setTimeout(() => window.print(), 50)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('afterprint', finish)
      document.body.classList.remove('printing-invite')
    }
  }, [onDone])

  return createPortal(
    <div className="invite-print-sheet hidden print:flex flex-col items-center text-center text-black bg-white p-12">
      <p style={{ fontSize: 20, marginBottom: 8 }}>Beitrittscode für die Gruppe</p>
      <h1 style={{ fontSize: 40, fontWeight: 600, marginBottom: 32 }}>{groupName}</h1>
      <img src={qr} alt="QR-Code zum Beitritt" style={{ width: 420, height: 420 }} />
      <p style={{ fontSize: 56, fontWeight: 600, letterSpacing: 4, margin: '32px 0 16px', fontVariantNumeric: 'tabular-nums' }}>
        {formatInviteCode(code)}
      </p>
      <p style={{ fontSize: 18, maxWidth: 520 }}>
        Beim ersten Start der App den Code eingeben oder den QR-Code scannen.
      </p>
    </div>,
    document.body,
  )
}

export function GroupInviteCode({ groupId, groupName }: { groupId: string; groupName: string }) {
  const queryClient = useQueryClient()
  const [confirmRotate, setConfirmRotate] = useState(false)
  const [printing, setPrinting] = useState(false)

  const { data: code, isLoading, error, refetch } = useQuery({
    queryKey: inviteCodeQueryKey(groupId),
    queryFn: () => fetchGroupInviteCode(groupId),
    retry: false,
  })
  const { copyState, copy, share, reset: resetCopy, canShare } = useShareText(code ? inviteCodeShareText(groupName, code) : null)

  const rotateMutation = useMutation({
    mutationFn: () => rotateGroupInviteCode(groupId),
    onSuccess: newCode => {
      queryClient.setQueryData(inviteCodeQueryKey(groupId), newCode)
      queryClient.invalidateQueries({ queryKey: inviteCodeQueryKey(groupId) })
      setConfirmRotate(false)
      resetCopy()
    },
  })

  const qr = useQrDataUrl(code)
  const link = code ? inviteLink(code) : null

  const buttonSecondary = 'text-[13px] bg-surface border border-hairline-strong text-body px-3 py-1.5 rounded-pill hover:bg-canvas disabled:opacity-50 transition-colors font-medium'
  const buttonPrimary = 'text-[13px] bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary px-3 py-1.5 rounded-pill transition-colors font-medium'

  return (
    <div>
      <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-3">Beitrittscode</p>

      {isLoading && <p className="text-muted text-[14px]">Lade…</p>}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[#dc2626] flex items-center justify-between gap-3">
          <span>{friendlyError(error)}</span>
          {(error as Error).message !== 'Forbidden' && (
            <button onClick={() => refetch()} className="underline underline-offset-2 shrink-0">Erneut versuchen</button>
          )}
        </div>
      )}

      {!isLoading && !error && (
        <div className="bg-canvas rounded-lg px-4 py-4">
          {code ? (
            <div className="flex flex-wrap items-center gap-6">
              {qr ? (
                <img
                  src={qr}
                  alt={`QR-Code zum Beitritt zur Gruppe ${groupName}`}
                  className="w-36 h-36 rounded-lg border border-hairline bg-white"
                />
              ) : (
                <div className="w-36 h-36 rounded-lg border border-hairline bg-white" aria-hidden />
              )}
              <div className="min-w-0">
                <p
                  className="font-mono text-[32px] text-ink tracking-[3px] leading-tight"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                  aria-label={`Beitrittscode ${code.split('').join(' ')}`}
                >
                  {formatInviteCode(code)}
                </p>
                <p className="text-muted text-[13px] mt-1 mb-3">
                  Teilnehmende öffnen den Link, geben den Code beim ersten Start der App ein oder scannen den QR-Code und gehören sofort zur Gruppe.
                </p>
                {link && (
                  <p className="text-[13px] text-body mb-3 break-all">
                    <span className="text-muted">Beitrittslink: </span>
                    <span className="font-mono">{link}</span>
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button onClick={copy} className={buttonSecondary}>
                    {copyLabel(copyState, 'Link und Code kopieren')}
                  </button>
                  {canShare && (
                    <button onClick={share} className={buttonSecondary}>
                      Teilen
                    </button>
                  )}
                  <button onClick={() => setPrinting(true)} disabled={!qr || printing} className={buttonSecondary}>
                    Drucken
                  </button>
                  {!confirmRotate && (
                    <button onClick={() => { rotateMutation.reset(); setConfirmRotate(true) }} className={buttonSecondary}>
                      Neuen Code erzeugen
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted text-[14px]">Für diese Gruppe gibt es noch keinen Beitrittscode.</p>
              <button onClick={() => rotateMutation.mutate()} disabled={rotateMutation.isPending} className={buttonPrimary}>
                {rotateMutation.isPending ? 'Erzeuge…' : 'Code erzeugen'}
              </button>
            </div>
          )}

          {confirmRotate && (
            <div role="alertdialog" aria-label="Neuen Code erzeugen" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-ink text-[14px] mb-3">
                Der bisherige Code und QR-Code funktionieren danach nicht mehr. Bestehende Mitglieder bleiben in der Gruppe.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => rotateMutation.mutate()}
                  disabled={rotateMutation.isPending}
                  className="text-[13px] bg-red-50 hover:bg-red-100 disabled:opacity-50 text-[#dc2626] border border-red-200 px-3 py-1.5 rounded-pill transition-colors font-medium"
                >
                  {rotateMutation.isPending ? '…' : 'Neuen Code erzeugen'}
                </button>
                <button
                  onClick={() => setConfirmRotate(false)}
                  disabled={rotateMutation.isPending}
                  className="text-[13px] text-muted hover:text-ink transition-colors px-2 py-1.5"
                >
                  Abbrechen
                </button>
              </div>
            </div>
          )}

          {rotateMutation.error && (
            <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[#dc2626]">
              {friendlyError(rotateMutation.error)}
            </p>
          )}
        </div>
      )}

      {printing && code && qr && (
        <PrintSheet groupName={groupName} code={code} qr={qr} onDone={() => setPrinting(false)} />
      )}
    </div>
  )
}
