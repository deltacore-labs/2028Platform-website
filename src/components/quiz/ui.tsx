import { useState, type CSSProperties, type ReactNode } from 'react'

export const inputClass =
  'w-full bg-surface text-ink rounded-lg px-3 py-2.5 border border-hairline-strong text-[15px] focus:outline-none focus:border-primary transition-colors placeholder:text-muted-soft'
export const primaryButtonClass =
  'min-h-10 bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary text-[14px] font-medium px-4 py-2 rounded-pill transition-colors'
export const secondaryButtonClass =
  'min-h-10 border border-hairline-strong bg-surface hover:bg-band disabled:opacity-40 text-ink text-[14px] font-medium px-4 py-2 rounded-pill transition-colors'
export const cardClass = 'bg-surface border border-hairline rounded-xl p-4 md:p-6'
export const sectionLabelClass = 'text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-3'

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-muted">{hint}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label, disabled }: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
        checked ? 'bg-primary' : 'bg-hairline-strong'
      }`}
    >
      <span className={`inline-block h-5 w-5 rounded-full shadow transition-transform ${checked ? 'translate-x-6 bg-on-primary' : 'translate-x-1 bg-white'}`} />
    </button>
  )
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-lg border border-red-100 bg-red-50 p-3 text-[13px] text-[#dc2626]">
      {children}
    </div>
  )
}

/** Zweistufiger Löschen-/Bestätigen-Knopf im Stil der übrigen Admin-Seiten. */
export function ConfirmButton({ label, confirmLabel, question, onConfirm, pending, ariaLabel, tone = 'danger' }: {
  label: string
  confirmLabel: string
  question: string
  onConfirm: () => void
  pending?: boolean
  ariaLabel?: string
  tone?: 'danger' | 'primary'
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button
        type="button"
        aria-label={ariaLabel ?? label}
        onClick={() => setAsking(true)}
        className={tone === 'danger'
          ? 'min-h-10 px-3 py-1.5 text-[13px] text-muted transition-colors hover:text-[#dc2626]'
          : secondaryButtonClass}
      >
        {label}
      </button>
    )
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="text-[13px] text-ink">{question}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() => { onConfirm(); setAsking(false) }}
        className="min-h-9 rounded-pill border border-red-200 bg-red-50 px-3 py-1.5 text-[13px] font-medium text-[#dc2626] transition-colors hover:bg-red-100 disabled:opacity-50"
      >
        {pending ? '…' : confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="min-h-9 px-2 py-1.5 text-[13px] text-muted hover:text-ink">
        Abbrechen
      </button>
    </span>
  )
}

export function Badge({ children, color }: { children: ReactNode; color: string }) {
  return (
    <span
      className="status-badge inline-flex items-center rounded-pill border px-2 py-0.5 text-[11px] font-semibold"
      style={{ '--badge-color': color, borderColor: `${color}55`, backgroundColor: `${color}14` } as CSSProperties}
    >
      {children}
    </span>
  )
}
