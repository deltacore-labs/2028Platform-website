import { toInitials } from '../lib/initials'

/** Zeigt den Übernehmer eines Notfalls als 3-Buchstaben-Kürzel (nie als vollen Namen). */
export function AssigneeChip({ name }: { name: string | null | undefined }) {
  const initials = toInitials(name)
  if (!initials) return null
  return (
    <span
      aria-label={`Übernommen von ${initials}`}
      className="inline-flex items-center rounded-pill bg-surface-strong px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.8px] text-ink-warm"
    >
      {initials}
    </span>
  )
}
