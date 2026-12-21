import { useEffect, useId, useRef } from 'react'
import type { EnforceRolesResult } from '../api/matrixRooms'

interface Props {
  isPending: boolean
  result: EnforceRolesResult | null
  /** Fehlermeldung des Servers (z. B. 503, wenn Matrix nicht konfiguriert ist). */
  error: string | null
  onCancel: () => void
  onConfirm: () => void
  onClose: () => void
}

const plural = (n: number) => (n === 1 ? 'Konto' : 'Konten')

export function EnforceMatrixRolesDialog({ isPending, result, error, onCancel, onConfirm, onClose }: Props) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const done = result !== null

  // Fokus beim Öffnen in den Dialog, beim Schließen zurück zum Auslöser.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    return () => previous?.focus()
  }, [])

  // Sichere Wahl zuerst: „Abbrechen“; nach dem Ergebnis „Schließen“.
  useEffect(() => {
    dialogRef.current?.querySelector<HTMLButtonElement>('button[data-initial]')?.focus()
  }, [done])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        if (done) onClose()
        else onCancel()
        return
      }
      if (event.key !== 'Tab') return
      const buttons = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
      if (buttons.length === 0) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !dialogRef.current?.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isPending, done, onCancel, onClose])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !isPending) (done ? onClose : onCancel)()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-2xl"
      >
        <h3 id={titleId} className="font-display text-[28px] text-ink">Matrix-Rollen durchsetzen</h3>

        {!done && (
          <>
            <div className="mt-3 space-y-2 text-[14px] text-body">
              <p>
                Alle verknüpften Matrix-Konten, deren Rolle den Chat nicht nutzen darf, werden gesperrt. Das betrifft vor
                allem alte Mini-Team-Konten, die vor der Rollentrennung angelegt wurden.
              </p>
              <p>Nur Leiter und Admins behalten Zugang. Die Aktion kann bei Bedarf wiederholt werden.</p>
            </div>
            {error && (
              <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                data-initial
                type="button"
                onClick={onCancel}
                disabled={isPending}
                className="text-[14px] bg-surface border border-hairline-strong text-ink px-4 py-2 rounded-pill hover:bg-canvas disabled:opacity-50 transition-colors font-medium"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isPending}
                className="text-[14px] bg-primary hover:bg-primary-deep disabled:opacity-50 text-on-primary px-4 py-2 rounded-pill transition-colors font-medium"
              >
                {isPending ? 'Wird ausgeführt…' : 'Jetzt durchsetzen'}
              </button>
            </div>
          </>
        )}

        {done && (
          <>
            <p role="status" className="mt-3 text-[15px] text-ink">
              {result.locked} {plural(result.locked)} gesperrt.
            </p>
            {result.failed.length > 0 && (
              <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                <p>
                  {result.failed.length} {plural(result.failed.length)}{' '}
                  {result.failed.length === 1 ? 'konnte' : 'konnten'} nicht gesperrt werden:
                </p>
                <ul className="mt-1 font-mono text-[12px]">
                  {result.failed.map(uid => <li key={uid}>{uid}</li>)}
                </ul>
              </div>
            )}
            <div className="mt-6 flex justify-end">
              <button
                data-initial
                type="button"
                onClick={onClose}
                className="text-[14px] bg-primary hover:bg-primary-deep text-on-primary px-4 py-2 rounded-pill transition-colors font-medium"
              >
                Schließen
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
