import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createGroupParentCodeIfMissing, fetchGroupParentCode, rotateGroupParentCode } from '../api/groups'
import { formatParentCode, parentCodeQrPayload, parentCodeShareText, parentLink } from '../lib/parentCode'
import { copyLabel, useShareText } from '../lib/useShareText'
import { useQrDataUrl } from '../lib/useQrDataUrl'

// Hinweis: Elterncodes und Elternlinks sind Zugangsdaten. Sie werden hier bewusst nie geloggt,
// nicht in eigene URLs geschrieben und nicht an Analytics gesendet.

export const parentCodeQueryKey = (groupId: string) => ['group-parent-code', groupId] as const

function isForbidden(error: unknown) {
  return (error as { response?: { status?: number } } | null)?.response?.status === 403
}

function friendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : ''
  if (isForbidden(error)) return 'Dafür fehlt die Berechtigung.'
  return message || 'Der Elterncode konnte nicht geladen werden.'
}

export function GroupParentCode({ groupId, groupName }: { groupId: string; groupName: string }) {
  const queryClient = useQueryClient()
  const [confirmRotate, setConfirmRotate] = useState(false)

  const { data: code, isLoading, error, refetch } = useQuery({
    queryKey: parentCodeQueryKey(groupId),
    queryFn: () => fetchGroupParentCode(groupId),
    retry: false,
  })
  const { copyState, copy, share, reset: resetCopy, canShare } = useShareText(code ? parentCodeShareText(groupName, code) : null)

  const rotateMutation = useMutation({
    mutationFn: () => rotateGroupParentCode(groupId),
    onSuccess: newCode => {
      queryClient.setQueryData(parentCodeQueryKey(groupId), newCode)
      setConfirmRotate(false)
      resetCopy()
    },
  })

  // Beim ersten Öffnen automatisch einen Code anlegen, wenn es noch keinen gibt –
  // nur einmal; bei Fehler greift der Fehlerzustand mit „Erneut versuchen“ (keine Schleife).
  const createMutation = useMutation({
    mutationFn: () => createGroupParentCodeIfMissing(groupId),
    onSuccess: newCode => queryClient.setQueryData(parentCodeQueryKey(groupId), newCode),
  })
  const autoCreateStarted = useRef(false)
  const { mutate: createCode } = createMutation
  useEffect(() => {
    if (code === null && !autoCreateStarted.current) {
      autoCreateStarted.current = true
      createCode()
    }
  }, [code, createCode])

  // QR-Inhalt trägt die Art „Eltern“, damit der Scan-Button der App ihn vom Beitrittscode unterscheidet.
  const qr = useQrDataUrl(code ? parentCodeQrPayload(code) : null)
  const link = code ? parentLink(code) : null

  // Ohne Berechtigung (403) wird die Karte gar nicht angezeigt.
  if (isForbidden(error) || isForbidden(createMutation.error)) return null

  const loadError = error ?? createMutation.error
  const waiting = isLoading || (code === null && !createMutation.isError)

  function retry() {
    if (createMutation.isError) createMutation.mutate()
    else refetch()
  }

  const buttonSecondary = 'text-[13px] bg-surface border border-hairline-strong text-body px-3 py-1.5 rounded-pill hover:bg-canvas disabled:opacity-50 transition-colors font-medium'

  return (
    <div>
      <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-3">Elterncode</p>

      {waiting && !loadError && <p className="text-muted text-[14px]">{isLoading ? 'Lade…' : 'Erzeuge…'}</p>}

      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[#dc2626] flex items-center justify-between gap-3">
          <span>{friendlyError(loadError)}</span>
          <button onClick={retry} className="underline underline-offset-2 shrink-0">Erneut versuchen</button>
        </div>
      )}

      {code && !loadError && (
        <div className="bg-canvas rounded-lg px-4 py-4">
          <div className="flex flex-wrap items-center gap-6">
            {qr ? (
              <img
                src={qr}
                alt={`QR-Code für Eltern der Gruppe ${groupName}`}
                className="w-36 h-36 rounded-lg border border-hairline bg-white"
              />
            ) : (
              <div className="w-36 h-36 rounded-lg border border-hairline bg-white" aria-hidden />
            )}
            <div className="min-w-0">
              <p
                className="font-mono text-[32px] text-ink tracking-[3px] leading-tight"
                style={{ fontVariantNumeric: 'tabular-nums' }}
                aria-label={`Elterncode ${code.split('').join(' ')}`}
              >
                {formatParentCode(code)}
              </p>
              <p className="text-muted text-[13px] mt-1 mb-3">
                Eltern öffnen den Link oder geben den Code in der App ein und sehen dann nur die Status-Meldungen der Leitung. Mit dem Code tritt niemand in die Gruppe ein.
              </p>
              {link && (
                <p className="text-[13px] text-body mb-3 break-all">
                  <span className="text-muted">Elternlink: </span>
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
                {!confirmRotate && (
                  <button onClick={() => { rotateMutation.reset(); setConfirmRotate(true) }} className={buttonSecondary}>
                    Code erneuern
                  </button>
                )}
              </div>
            </div>
          </div>

          {confirmRotate && (
            <div role="alertdialog" aria-label="Neuen Elterncode erzeugen?" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-ink text-[14px] font-medium mb-1">Neuen Elterncode erzeugen?</p>
              <p className="text-ink text-[14px] mb-3">
                Der bisherige Code funktioniert danach nicht mehr. Eltern, die schon verknüpft sind, bleiben es.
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
    </div>
  )
}
