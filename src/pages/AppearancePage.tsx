import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchDioceses, updateDioceseTheme } from '../api/dioceses'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import {
  DEFAULT_SETTINGS,
  MIN_ACCENT_CONTRAST,
  THEMES,
  THEME_IDS,
  contrastRatio,
  isHexColor,
  isUsableAccent,
  resolveColors,
  type Theme,
} from '../theme/themes'

const ACCENT_PRESETS: { label: string; hex: string }[] = [
  { label: 'Blau', hex: '#0057d2' },
  { label: 'Violett', hex: '#6d28d9' },
  { label: 'Petrol', hex: '#0f766e' },
  { label: 'Grün', hex: '#1d8529' },
  { label: 'Orange', hex: '#c2410c' },
  { label: 'Rot', hex: '#b91c1c' },
  { label: 'Schwarz', hex: '#000000' },
]

/** Mini-Vorschau eines Designs, gezeichnet mit dessen eigenen Werten (unabhängig vom aktiven Design). */
function ThemePreview({ theme, accent }: { theme: Theme; accent: string | null }) {
  const c = resolveColors(theme.id, accent)
  return (
    <div
      aria-hidden="true"
      className="flex h-28 gap-2 overflow-hidden p-2"
      style={{ background: c.canvas, borderRadius: theme.radii.xl, fontFamily: theme.font }}
    >
      <div className="w-1/4 p-1.5" style={{ background: c['canvas-soft'], borderRadius: theme.radii.lg }}>
        <div className="mb-1 h-2 w-3/4" style={{ background: c.ink, borderRadius: 2 }} />
        <div className="mb-1 flex h-3 items-center px-1" style={{ background: c['band-blue'], borderRadius: theme.radii.lg }}>
          <div className="h-1 w-full" style={{ background: c.primary, borderRadius: 1 }} />
        </div>
        <div className="h-1 w-2/3" style={{ background: c['muted-soft'], borderRadius: 1 }} />
      </div>
      <div
        className="flex-1 p-2"
        style={{ background: c.surface, border: `1px solid ${c.hairline}`, borderRadius: theme.radii.xl }}
      >
        <div className="mb-1.5 h-2.5 w-1/2" style={{ background: c.ink, borderRadius: 2 }} />
        <div className="mb-1 h-1.5 w-full" style={{ background: c.muted, opacity: 0.5, borderRadius: 2 }} />
        <div className="mb-2 h-1.5 w-4/5" style={{ background: c.muted, opacity: 0.5, borderRadius: 2 }} />
        <div className="h-5 w-16" style={{ background: c.primary, borderRadius: theme.radii.pill }} />
      </div>
    </div>
  )
}

export function AppearancePage() {
  const { appUser } = useAuth()
  const { settings, setPreview } = useTheme()
  const queryClient = useQueryClient()
  const dioceseId = appUser?.dioceseId ?? null
  const canEdit = appUser?.role === 'miniteam' && !!appUser.isDioceseAdmin && dioceseId !== null

  const { data: dioceses } = useQuery({ queryKey: ['dioceses'], queryFn: fetchDioceses, enabled: canEdit })
  const dioceseName = dioceses?.find(d => d.id === dioceseId)?.name

  // Entwurf: wird sofort probeweise angezeigt, aber erst mit „Speichern" für das ganze Bistum übernommen.
  const [draft, setDraftState] = useState(settings)
  const { theme, accent } = draft
  const [hexInput, setHexInput] = useState(settings.accent ?? '')
  const [error, setError] = useState<string | null>(null)

  const setDraft = (next: typeof draft) => {
    setDraftState(next)
    setPreview(next)
  }
  useEffect(() => () => setPreview(null), [setPreview])

  const dirty = theme !== settings.theme || accent !== settings.accent
  const activeAccent = resolveColors(theme, accent).primary

  const saveMutation = useMutation({
    mutationFn: () => updateDioceseTheme(dioceseId as string, theme, accent),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['dioceses'] })
      setPreview(null)
    },
  })

  if (!canEdit) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-8">
        <div role="alert" className="rounded-xl border border-hairline bg-surface p-6 text-[14px] text-body">
          Das Design legt der Bistums-Admin des jeweiligen Bistums fest. Der globale Admin kann es nicht ändern.
        </div>
      </div>
    )
  }

  function clearDraft() {
    setHexInput('')
    setError(null)
  }

  /** Vollständigen Farbwert übernehmen; zu helle Farben werden abgelehnt. */
  function submitAccent(value: string) {
    setHexInput(value)
    if (!isUsableAccent(value)) {
      const ratio = contrastRatio(value, '#ffffff').toFixed(1)
      setError(`Zu hell für weiße Schrift (Kontrast ${ratio}:1, nötig sind ${MIN_ACCENT_CONTRAST}:1). Bitte eine dunklere Farbe wählen.`)
      return
    }
    setError(null)
    setDraft({ theme, accent: value.toLowerCase() })
  }

  function onHexInput(raw: string) {
    const value = raw.trim()
    setHexInput(value)
    if (value.length < 7) {
      setError(null)
    } else if (isHexColor(value)) {
      submitAccent(value)
    } else {
      setError('Bitte eine Farbe im Format #rrggbb eingeben.')
    }
  }

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <div className="mb-7">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Nur für Bistums-Admins</p>
        <h2 className="font-display text-[32px] font-light tracking-[-0.01em] text-ink">Darstellung</h2>
        <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
          Design und Akzentfarbe für {dioceseName ? `das Bistum ${dioceseName}` : 'dein Bistum'}. Die Einstellung gilt im Panel für alle
          Personen dieses Bistums. Die öffentliche Startseite bleibt unverändert.
        </p>
      </div>

      <section className="mb-8">
        <h3 id="theme-heading" className="mb-3 text-[15px] font-medium text-ink">Design</h3>
        <div role="radiogroup" aria-labelledby="theme-heading" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEME_IDS.map(id => {
            const t = THEMES[id]
            const selected = id === theme
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setDraft({ theme: id, accent: null })
                  clearDraft()
                }}
                className={`rounded-xl border bg-surface p-3 text-left transition-colors ${
                  selected ? 'border-primary ring-2 ring-primary' : 'border-hairline hover:border-hairline-strong'
                }`}
              >
                <ThemePreview theme={t} accent={selected ? accent : null} />
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[14px] font-medium text-ink">{t.label}</span>
                  {selected && <span className="text-[12px] font-medium text-primary">Aktiv</span>}
                </div>
                <p className="mt-0.5 text-[12px] leading-4 text-muted">{t.description}</p>
              </button>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="accent-heading" className="rounded-xl border border-hairline bg-surface p-4 md:p-5">
        <h3 id="accent-heading" className="text-[15px] font-medium text-ink">Akzentfarbe</h3>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          Für Buttons, Links und die aktive Navigation. Helle Farben sind nicht möglich, weil weiße Schrift darauf lesbar bleiben muss.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Farbvorschläge">
          {ACCENT_PRESETS.map(preset => (
            <button
              key={preset.hex}
              type="button"
              title={preset.label}
              aria-label={preset.label}
              aria-pressed={accent === preset.hex}
              onClick={() => submitAccent(preset.hex)}
              className={`h-9 w-9 rounded-full border-2 ${accent === preset.hex ? 'border-ink' : 'border-surface ring-1 ring-hairline'}`}
              style={{ background: preset.hex }}
            />
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[13px] text-body">
            <span>Eigene Farbe</span>
            <input
              type="color"
              value={activeAccent}
              onChange={event => submitAccent(event.target.value)}
              aria-label="Eigene Akzentfarbe wählen"
              className="h-9 w-12 cursor-pointer rounded-lg border border-hairline-strong bg-surface p-0.5"
            />
          </label>
          <input
            type="text"
            value={hexInput}
            onChange={event => onHexInput(event.target.value)}
            placeholder={activeAccent}
            maxLength={7}
            spellCheck={false}
            aria-label="Akzentfarbe als Hex-Wert"
            aria-invalid={error !== null}
            className="w-28 rounded-lg border border-hairline-strong bg-surface px-3 py-2 font-mono text-[14px] text-ink placeholder:text-muted-soft focus:border-primary focus:outline-none"
          />
          {accent && (
            <button
              type="button"
              onClick={() => {
                setDraft({ theme, accent: null })
                clearDraft()
              }}
              className="rounded-pill border border-hairline-strong px-3 py-2 text-[13px] font-medium text-body hover:bg-band"
            >
              Farbe des Designs verwenden
            </button>
          )}
        </div>

        {error && <p role="alert" className="mt-3 text-[13px] text-red-700">{error}</p>}
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => saveMutation.mutate()}
          disabled={!dirty || saveMutation.isPending}
          className="rounded-pill bg-primary px-4 py-2.5 text-[13px] font-medium text-on-primary hover:bg-primary-deep disabled:opacity-40"
        >
          {saveMutation.isPending ? 'Wird gespeichert…' : 'Speichern'}
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(DEFAULT_SETTINGS)
            clearDraft()
          }}
          className="rounded-pill border border-hairline-strong px-4 py-2.5 text-[13px] font-medium text-body hover:bg-band"
        >
          Auf SAP-Standard zurücksetzen
        </button>
        {dirty && !saveMutation.isPending && <span className="text-[12px] text-muted">Vorschau – noch nicht gespeichert</span>}
        {saveMutation.isSuccess && !dirty && <span role="status" className="text-[12px] text-muted">Gespeichert</span>}
      </div>
      {saveMutation.isError && (
        <p role="alert" className="mt-3 text-[13px] text-red-700">
          Speichern fehlgeschlagen: {(saveMutation.error as Error).message}
        </p>
      )}
    </div>
  )
}
