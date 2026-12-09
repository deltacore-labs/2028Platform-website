import { useEffect, useId, useRef, useState } from 'react'
import { MAX_RESOLUTION_NOTE_LENGTH, validateResolutionNote } from '../lib/emergencyWorkflow'

interface Props {
  /** Kurzbeschreibung des Notfalls, z. B. „Notfall – Max Melder“. */
  reportLabel: string
  isPending: boolean
  /** Fehlermeldung des Servers (z. B. fehlende Berechtigung). */
  error: string | null
  onCancel: () => void
  onConfirm: (note: string) => void
}

/**
 * Zweiter Schritt beim Abschließen: Abschlussnotiz („Was wurde gemacht?“, Pflicht)
 * plus ausdrückliche Bestätigung. Abgeschlossen wird nur über diesen Dialog.
 */
export function ResolveEmergencyDialog({ reportLabel, isPending, error, onCancel, onConfirm }: Props) {
  const [note, setNote] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const titleId = useId()
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const validation = validateResolutionNote(note)
  const canSubmit = validation.valid && confirmed && !isPending

  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) onCancel()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isPending, onCancel])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !isPending) onCancel()
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-2xl"
        onSubmit={event => {
          event.preventDefault()
          if (validation.valid && confirmed && !isPending) onConfirm(validation.note)
        }}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.8px] text-muted">{reportLabel}</p>
        <h3 id={titleId} className="mt-1 font-display text-[28px] text-ink">
          Notfall abschließen
        </h3>

        <label className="mt-5 block text-[13px] font-medium text-ink" htmlFor={`${titleId}-note`}>
          Was wurde gemacht? <span className="text-[#dc2626]" aria-hidden="true">*</span>
        </label>
        <textarea
          id={`${titleId}-note`}
          ref={textareaRef}
          required
          rows={4}
          maxLength={MAX_RESOLUTION_NOTE_LENGTH}
          value={note}
          onChange={event => setNote(event.target.value)}
          disabled={isPending}
          placeholder="z. B. Erste Hilfe geleistet, Person an Sanitätsdienst übergeben"
          className="mt-1.5 w-full rounded-xl border border-hairline bg-canvas-soft px-3 py-2 text-[14px] text-ink outline-none focus:border-hairline-strong"
        />

        <label className="mt-4 flex items-start gap-2.5 text-[13px] text-body">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={event => setConfirmed(event.target.checked)}
            disabled={isPending}
            className="mt-0.5 h-4 w-4 accent-[#292524]"
          />
          <span>Ich bestätige, dass dieser Notfall abgeschlossen ist und die Notiz stimmt.</span>
        </label>

        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-[#dc2626]">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="rounded-pill border border-hairline-strong px-4 py-2 text-[13px] font-medium text-ink-warm transition-colors hover:bg-canvas disabled:opacity-50"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-pill border border-[#bbf7d0] bg-[#f0faf4] px-4 py-2 text-[13px] font-medium text-[#16a34a] transition-colors hover:bg-[#dcfce7] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? 'Wird abgeschlossen…' : 'Notfall abschließen'}
          </button>
        </div>
      </form>
    </div>
  )
}
