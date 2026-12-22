import type { KeyboardEvent } from 'react'
import { useTheme } from '../context/ThemeContext'
import type { ColorSchemePreference } from '../theme/themes'

const OPTIONS: Array<{ value: ColorSchemePreference; label: string; icon: string }> = [
  { value: 'system', label: 'System', icon: 'M4 5h16v11H4zM9 20h6M12 16v4' },
  { value: 'light', label: 'Hell', icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' },
  { value: 'dark', label: 'Dunkel', icon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z' },
]

/** Wahl der Darstellung (System / Hell / Dunkel). Gilt pro Gerät und wird lokal gespeichert. */
export function ColorSchemeToggle({ className = '' }: { className?: string }) {
  const { colorSchemePreference, setColorSchemePreference } = useTheme()

  // Pfeiltasten wählen den Nachbarn, wie bei einer Radiogruppe üblich.
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = OPTIONS[(index + step + OPTIONS.length) % OPTIONS.length]
    setColorSchemePreference(next.value)
    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
    buttons?.[(index + step + OPTIONS.length) % OPTIONS.length]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label="Darstellung"
      className={`inline-flex gap-0.5 rounded-full bg-band p-0.5 ${className}`}
    >
      {OPTIONS.map((option, index) => {
        const checked = colorSchemePreference === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={option.label}
            title={option.label}
            tabIndex={checked ? 0 : -1}
            onClick={() => setColorSchemePreference(option.value)}
            onKeyDown={event => onKeyDown(event, index)}
            className={`grid h-7 min-w-7 flex-1 place-items-center rounded-full transition-colors ${
              checked ? 'bg-surface text-ink shadow-sm ring-1 ring-hairline' : 'text-muted hover:text-ink'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={option.icon} />
            </svg>
          </button>
        )
      })}
    </div>
  )
}
