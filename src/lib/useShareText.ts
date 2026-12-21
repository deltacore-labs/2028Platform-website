import { useCallback, useEffect, useRef, useState } from 'react'

export type CopyState = 'idle' | 'copied' | 'failed'

const RESET_AFTER_MS = 2500

function nativeShareAvailable() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function'
}

/**
 * Kopieren und (falls der Browser es kann) Teilen eines fertigen Textes. Abbrechen des
 * Teilen-Dialogs ist kein Fehler; jeder andere Teilen-Fehler fällt auf Kopieren zurück.
 * Der Text enthält Zugangsdaten und wird deshalb nirgends geloggt.
 */
export function useShareText(text: string | null) {
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const flash = useCallback((state: CopyState) => {
    setCopyState(state)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopyState('idle'), RESET_AFTER_MS)
  }, [])

  const copy = useCallback(async () => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      flash('copied')
    } catch {
      flash('failed')
    }
  }, [text, flash])

  const share = useCallback(async () => {
    if (!text) return
    if (!nativeShareAvailable()) return copy()
    try {
      await navigator.share({ text })
    } catch (error) {
      if ((error as { name?: string } | null)?.name === 'AbortError') return
      await copy()
    }
  }, [text, copy])

  const reset = useCallback(() => {
    window.clearTimeout(timer.current)
    setCopyState('idle')
  }, [])

  return { copyState, copy, share, reset, canShare: nativeShareAvailable() }
}

export function copyLabel(state: CopyState, idle: string) {
  return state === 'copied' ? '✓ Kopiert' : state === 'failed' ? 'Kopieren nicht möglich' : idle
}
