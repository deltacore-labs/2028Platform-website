import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createQuizQuestion,
  createQuizStation,
  deleteQuizQuestion,
  deleteQuizStation,
  fetchQuizAdminStations,
  fetchQuizAnalytics,
  fetchQuizLeaderboard,
  fetchQuizResultsCsv,
  quizErrorMessage,
  quizKeys,
  resetQuizLeaderboard,
  updateQuizQuestion,
  updateQuizStation,
  type QuizAdminQuestion,
  type QuizAdminStation,
  type QuizAnalytics,
} from '../api/quiz'
import { useAuth } from '../context/AuthContext'
import {
  formatCoordinate,
  formatNumber,
  formatRate,
  nextSortOrder,
  parseQuestionForm,
  parseStationForm,
  questionToForm,
  sortQuestionsByDifficulty,
  stationToForm,
  type QuestionFormState,
  type StationFormState,
} from '../lib/quizAdminForm'
import { QuizMap, type QuizMapMarker } from '../components/quiz/QuizMap'
import { QuizLeaderboardView, SegmentedTabs } from '../components/quiz/QuizLeaderboardView'
import {
  Badge,
  cardClass,
  ConfirmButton,
  ErrorBox,
  Field,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  sectionLabelClass,
  Toggle,
} from '../components/quiz/ui'

type Tab = 'stations' | 'live' | 'analytics'


const OPTION_LETTERS = ['A', 'B', 'C', 'D']
const ACTIVE_COLOR = '#0057d2'
const INACTIVE_COLOR = '#8396a8'
const MANUAL_COLOR = '#e76500'

function useInvalidateQuiz() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['quiz'] })
}

export function QuizAdminPage() {
  const { appUser } = useAuth()
  const [tab, setTab] = useState<Tab>('stations')
  const stationsQuery = useQuery({ queryKey: quizKeys.adminStations, queryFn: fetchQuizAdminStations })
  const stations = useMemo(() => stationsQuery.data ?? [], [stationsQuery.data])

  return (
    <div className="max-w-6xl p-4 md:p-8">
      <div className="mb-6">
        <h2 className="font-display text-[32px] text-ink" style={{ fontWeight: 500 }}>Quiz-Tour</h2>
        <p className="mt-0.5 text-[13px] tracking-[0.16px] text-muted">
          {stations.length} Stationen · {stations.reduce((n, s) => n + s.questions.length, 0)} Fragen
        </p>
      </div>

      <div className="mb-6">
        <SegmentedTabs
          label="Bereich"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'stations', label: 'Stationen' },
            { value: 'live', label: 'Live' },
            { value: 'analytics', label: 'Auswertung' },
          ]}
        />
      </div>

      {stationsQuery.error && (
        <div className="mb-4">
          <ErrorBox>Stationen konnten nicht geladen werden: {quizErrorMessage(stationsQuery.error)}</ErrorBox>
        </div>
      )}

      {tab === 'stations' && <StationsTab stations={stations} isLoading={stationsQuery.isLoading} />}
      {tab === 'live' && <LiveTab stations={stations} isAdmin={appUser?.role === 'admin'} />}
      {tab === 'analytics' && <AnalyticsTab stations={stations} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Stationen

function StationsTab({ stations, isLoading }: { stations: QuizAdminStation[]; isLoading: boolean }) {
  const invalidate = useInvalidateQuiz()
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<StationFormState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const editingStation = stations.find(s => s.id === editingId) ?? null

  const markers: QuizMapMarker[] = stations.map(s => ({
    id: s.id,
    name: s.name,
    lat: s.lat,
    lng: s.lng,
    radiusMeters: s.radiusMeters,
    color: !s.active ? INACTIVE_COLOR : s.manualUnlock ? MANUAL_COLOR : ACTIVE_COLOR,
    dimmed: !s.active,
  }))

  function startEdit(station: QuizAdminStation) {
    setEditingId(station.id)
    setForm(stationToForm(station))
    setError(null)
  }

  function startNew() {
    setEditingId('new')
    setForm(stationToForm(undefined, nextSortOrder(stations)))
    setError(null)
  }

  function close() {
    setEditingId(null)
    setForm(null)
    setError(null)
  }

  const saveMutation = useMutation({
    mutationFn: async (f: StationFormState) => {
      const parsed = parseStationForm(f)
      if (!parsed.ok) throw new Error(parsed.error)
      return editingId === 'new' || !editingId
        ? createQuizStation(parsed.value)
        : updateQuizStation(editingId, parsed.value)
    },
    onSuccess: saved => {
      setEditingId(saved.id)
      setForm(stationToForm(saved))
      setError(null)
      invalidate()
    },
    onError: err => setError(quizErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteQuizStation(id),
    onSuccess: (_data, id) => {
      if (editingId === id) close()
      invalidate()
    },
    onError: err => setError(quizErrorMessage(err)),
  })

  const draftLat = form ? Number(form.lat.replace(',', '.')) : NaN
  const draftLng = form ? Number(form.lng.replace(',', '.')) : NaN
  const draft = form && form.lat.trim() && form.lng.trim() && Number.isFinite(draftLat) && Number.isFinite(draftLng)
    ? { lat: draftLat, lng: draftLng, radiusMeters: Number(form.radius) || 0 }
    : null

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <QuizMap
          markers={markers}
          selectedId={editingId === 'new' ? null : editingId}
          onMarkerClick={id => {
            const station = stations.find(s => s.id === id)
            if (station) startEdit(station)
          }}
          onMapClick={form ? (lat, lng) => setForm(f => f && { ...f, lat: formatCoordinate(lat), lng: formatCoordinate(lng) }) : undefined}
          draft={draft}
          className="h-[320px] md:h-[420px]"
        />
        <p className="text-[12px] text-muted">
          {form
            ? 'Auf die Karte klicken, um die Koordinaten der Station zu setzen.'
            : 'Station auf der Karte oder in der Liste anklicken, um sie zu bearbeiten.'}
        </p>

        <div className="flex items-center justify-between gap-3">
          <p className={sectionLabelClass + ' mb-0'}>Stationen</p>
          <button type="button" onClick={startNew} className={primaryButtonClass}>Neue Station</button>
        </div>

        {isLoading && <p className="text-[14px] text-muted">Lade…</p>}
        {!isLoading && stations.length === 0 && <p className="text-[14px] text-muted">Noch keine Stationen angelegt.</p>}

        <ul className="space-y-2">
          {stations.map((s, index) => (
            <li
              key={s.id}
              className={`rounded-xl border bg-surface ${s.id === editingId ? 'border-primary' : 'border-hairline'}`}
            >
              <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                <button type="button" onClick={() => startEdit(s)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-[15px] font-medium text-ink">
                    {index + 1}. {s.name}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                    <span>{s.radiusMeters} m</span>
                    <span>·</span>
                    <span>{s.questions.length} {s.questions.length === 1 ? 'Frage' : 'Fragen'}</span>
                    {!s.active && <Badge color={INACTIVE_COLOR}>Inaktiv</Badge>}
                    {s.manualUnlock && <Badge color={MANUAL_COLOR}>Manuell freigegeben</Badge>}
                  </span>
                </button>
                <button type="button" onClick={() => startEdit(s)} className="min-h-10 px-3 text-[13px] text-muted hover:text-ink">
                  Bearbeiten
                </button>
                <ConfirmButton
                  label="Löschen"
                  ariaLabel={`${s.name} löschen`}
                  question="Station samt Fragen und Antworten löschen?"
                  confirmLabel="Löschen"
                  pending={deleteMutation.isPending}
                  onConfirm={() => deleteMutation.mutate(s.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-4">
        {form ? (
          <>
            <StationForm
              title={editingId === 'new' ? 'Neue Station' : 'Station bearbeiten'}
              form={form}
              onChange={setForm}
              onSubmit={() => saveMutation.mutate(form)}
              onCancel={close}
              pending={saveMutation.isPending}
              error={error}
            />
            {editingStation && <QuestionsSection station={editingStation} />}
            {editingId === 'new' && (
              <p className="text-[13px] text-muted">Fragen können nach dem ersten Speichern hinzugefügt werden.</p>
            )}
          </>
        ) : (
          <div className={cardClass}>
            <p className="text-[14px] text-muted">
              Wähle eine Station aus oder lege eine neue an. Jede Station braucht Koordinaten, einen Radius (10–1000 m)
              und mindestens eine aktive Frage, damit sie abgeschlossen werden kann.
            </p>
          </div>
        )}
        {error && !form && <ErrorBox>{error}</ErrorBox>}
      </div>
    </div>
  )
}

function StationForm({ title, form, onChange, onSubmit, onCancel, pending, error }: {
  title: string
  form: StationFormState
  onChange: (form: StationFormState) => void
  onSubmit: () => void
  onCancel: () => void
  pending: boolean
  error: string | null
}) {
  const set = <K extends keyof StationFormState>(key: K, value: StationFormState[K]) => onChange({ ...form, [key]: value })
  return (
    <form
      className={cardClass + ' space-y-4'}
      onSubmit={event => { event.preventDefault(); onSubmit() }}
      aria-label={title}
    >
      <p className={sectionLabelClass}>{title}</p>
      <Field label="Name">
        <input className={inputClass} value={form.name} maxLength={200} onChange={e => set('name', e.target.value)} />
      </Field>
      <Field label="Beschreibung">
        <textarea className={inputClass} rows={3} value={form.description} maxLength={2000} onChange={e => set('description', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Breitengrad">
          <input className={inputClass} inputMode="decimal" value={form.lat} onChange={e => set('lat', e.target.value)} placeholder="41.9022" />
        </Field>
        <Field label="Längengrad">
          <input className={inputClass} inputMode="decimal" value={form.lng} onChange={e => set('lng', e.target.value)} placeholder="12.4539" />
        </Field>
        <Field label="Radius (m)" hint="10–1000 m">
          <input className={inputClass} type="number" min={10} max={1000} value={form.radius} onChange={e => set('radius', e.target.value)} />
        </Field>
        <Field label="Reihenfolge">
          <input className={inputClass} type="number" min={0} step={1} value={form.sortOrder} onChange={e => set('sortOrder', e.target.value)} />
        </Field>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span>
          <span className="block text-[14px] text-ink">Aktiv</span>
          <span className="block text-[12px] text-muted">Inaktive Stationen sind für Teilnehmende unsichtbar.</span>
        </span>
        <Toggle label="Aktiv" checked={form.active} onChange={v => set('active', v)} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span>
          <span className="block text-[14px] text-ink">Manuell freigeben</span>
          <span className="block text-[12px] text-muted">Für alle spielbar, unabhängig vom Standort (für Tests).</span>
        </span>
        <Toggle label="Manuell freigeben" checked={form.manualUnlock} onChange={v => set('manualUnlock', v)} />
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primaryButtonClass}>{pending ? 'Speichern…' : 'Speichern'}</button>
        <button type="button" onClick={onCancel} className={secondaryButtonClass}>Schließen</button>
      </div>
    </form>
  )
}

function QuestionsSection({ station }: { station: QuizAdminStation }) {
  const invalidate = useInvalidateQuiz()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteQuizQuestion(id),
    onSuccess: () => { setError(null); invalidate() },
    onError: err => setError(quizErrorMessage(err)),
  })

  return (
    <div className={cardClass + ' space-y-3'}>
      <div className="flex items-center justify-between gap-3">
        <p className={sectionLabelClass + ' mb-0'}>Fragen ({station.questions.length})</p>
        {editing !== 'new' && (
          <button type="button" className={secondaryButtonClass} onClick={() => setEditing('new')}>Frage hinzufügen</button>
        )}
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      {editing === 'new' && (
        <QuestionForm
          key={`new-${station.id}`}
          stationId={station.id}
          initial={questionToForm(undefined, nextSortOrder(station.questions))}
          onDone={() => setEditing(null)}
        />
      )}
      {station.questions.length === 0 && editing !== 'new' && (
        <p className="text-[14px] text-muted">Noch keine Fragen. Ohne aktive Frage kann die Station nicht abgeschlossen werden.</p>
      )}
      <ul className="space-y-2">
        {station.questions.map((q, i) => (
          <li key={q.id} className="rounded-lg border border-hairline">
            {editing === q.id ? (
              <div className="p-3">
                <QuestionForm key={q.id} stationId={station.id} question={q} initial={questionToForm(q)} onDone={() => setEditing(null)} />
              </div>
            ) : (
              <div className="flex flex-wrap items-start gap-2 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-ink">{i + 1}. {q.question}</p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    Richtig: {OPTION_LETTERS[q.correctIndex]} – {q.options[q.correctIndex]} · {q.basePoints} Punkte
                    {!q.active && ' · inaktiv'}
                  </p>
                </div>
                <button type="button" onClick={() => setEditing(q.id)} className="min-h-10 px-3 text-[13px] text-muted hover:text-ink">
                  Bearbeiten
                </button>
                <ConfirmButton
                  label="Löschen"
                  ariaLabel={`Frage ${i + 1} löschen`}
                  question="Frage samt Antworten löschen?"
                  confirmLabel="Löschen"
                  pending={deleteMutation.isPending}
                  onConfirm={() => deleteMutation.mutate(q.id)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function QuestionForm({ stationId, question, initial, onDone }: {
  stationId: string
  question?: QuizAdminQuestion
  initial: QuestionFormState
  onDone: () => void
}) {
  const invalidate = useInvalidateQuiz()
  const [form, setForm] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof QuestionFormState>(key: K, value: QuestionFormState[K]) => setForm(f => ({ ...f, [key]: value }))

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsed = parseQuestionForm(form)
      if (!parsed.ok) throw new Error(parsed.error)
      return question ? updateQuizQuestion(question.id, parsed.value) : createQuizQuestion(stationId, parsed.value)
    },
    onSuccess: () => { invalidate(); onDone() },
    onError: err => setError(quizErrorMessage(err)),
  })

  const radioName = `correct-${question?.id ?? `new-${stationId}`}`

  return (
    <form
      className="space-y-3"
      aria-label={question ? 'Frage bearbeiten' : 'Neue Frage'}
      onSubmit={event => { event.preventDefault(); saveMutation.mutate() }}
    >
      <Field label="Frage">
        <textarea className={inputClass} rows={2} maxLength={1000} value={form.question} onChange={e => set('question', e.target.value)} />
      </Field>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-[13px] font-medium text-ink">Antworten (richtige markieren)</legend>
        {form.options.map((option, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="radio"
              name={radioName}
              checked={form.correctIndex === i}
              onChange={() => set('correctIndex', i)}
              aria-label={`Antwort ${OPTION_LETTERS[i]} ist richtig`}
              className="h-5 w-5 shrink-0 accent-[rgb(var(--c-primary))]"
            />
            <span className="w-5 shrink-0 text-[13px] font-semibold text-muted">{OPTION_LETTERS[i]}</span>
            <input
              className={inputClass}
              value={option}
              maxLength={200}
              aria-label={`Antwort ${OPTION_LETTERS[i]}`}
              onChange={e => {
                const options = [...form.options] as QuestionFormState['options']
                options[i] = e.target.value
                set('options', options)
              }}
            />
          </div>
        ))}
      </fieldset>
      <Field label="Erklärung (wird nach der Antwort angezeigt)">
        <textarea className={inputClass} rows={2} maxLength={2000} value={form.explanation} onChange={e => set('explanation', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Basispunkte" hint="0–1000, plus bis zu 50 Zeitbonus">
          <input className={inputClass} type="number" min={0} max={1000} step={1} value={form.basePoints} onChange={e => set('basePoints', e.target.value)} />
        </Field>
        <Field label="Reihenfolge">
          <input className={inputClass} type="number" min={0} step={1} value={form.sortOrder} onChange={e => set('sortOrder', e.target.value)} />
        </Field>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[14px] text-ink">Aktiv</span>
        <Toggle label="Frage aktiv" checked={form.active} onChange={v => set('active', v)} />
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saveMutation.isPending} className={primaryButtonClass}>
          {saveMutation.isPending ? 'Speichern…' : question ? 'Frage speichern' : 'Frage anlegen'}
        </button>
        <button type="button" onClick={onDone} className={secondaryButtonClass}>Abbrechen</button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Live

function LiveTab({ stations, isAdmin }: { stations: QuizAdminStation[]; isAdmin: boolean }) {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateQuiz()
  const [error, setError] = useState<string | null>(null)
  const [resetDone, setResetDone] = useState(false)
  const leaderboard = useQuery({
    queryKey: quizKeys.leaderboard,
    queryFn: fetchQuizLeaderboard,
    refetchInterval: 15_000,
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, manualUnlock }: { id: string; manualUnlock: boolean }) => updateQuizStation(id, { manualUnlock }),
    onSuccess: saved => {
      setError(null)
      queryClient.setQueryData<QuizAdminStation[]>(quizKeys.adminStations, prev => prev?.map(s => (s.id === saved.id ? saved : s)))
      invalidate()
    },
    onError: err => setError(quizErrorMessage(err)),
  })

  const resetMutation = useMutation({
    mutationFn: resetQuizLeaderboard,
    onSuccess: () => { setError(null); setResetDone(true); invalidate() },
    onError: err => setError(quizErrorMessage(err)),
  })

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className={cardClass + ' space-y-3'}>
        <p className={sectionLabelClass}>Manuelle Freigabe</p>
        <p className="text-[13px] text-muted">
          Für Tests: Eine manuell freigegebene Station ist für alle spielbar – unabhängig vom GPS-Standort.
        </p>
        {error && <ErrorBox>{error}</ErrorBox>}
        {stations.length === 0 && <p className="text-[14px] text-muted">Noch keine Stationen.</p>}
        <ul className="divide-y divide-hairline-soft">
          {stations.map(s => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-[14px] text-ink">{s.name}</span>
                {!s.active && <span className="text-[12px] text-muted">inaktiv</span>}
              </span>
              <Toggle
                label={`${s.name} manuell freigeben`}
                checked={s.manualUnlock}
                disabled={toggleMutation.isPending}
                onChange={manualUnlock => toggleMutation.mutate({ id: s.id, manualUnlock })}
              />
            </li>
          ))}
        </ul>
      </div>

      <div className={cardClass + ' space-y-4'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={sectionLabelClass + ' mb-0'}>Live-Rangliste</p>
          <span className="text-[12px] text-muted">
            {leaderboard.isFetching ? 'Aktualisiere…' : 'Aktualisiert alle 15 s'}
          </span>
        </div>
        <QuizLeaderboardView data={leaderboard.data} isLoading={leaderboard.isLoading} error={leaderboard.error} />
        {isAdmin && (
          <div className="border-t border-hairline pt-4">
            <ConfirmButton
              tone="primary"
              label="Rangliste zurücksetzen"
              question="Alle Antworten und Freischaltungen löschen?"
              confirmLabel="Zurücksetzen"
              pending={resetMutation.isPending}
              onConfirm={() => { setResetDone(false); resetMutation.mutate() }}
            />
            {resetDone && <p className="mt-2 text-[13px] text-[#188918]" role="status">Rangliste wurde zurückgesetzt.</p>}
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Auswertung

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function AnalyticsTab({ stations }: { stations: QuizAdminStation[] }) {
  const analytics = useQuery({ queryKey: quizKeys.analytics, queryFn: fetchQuizAnalytics })
  const [exportError, setExportError] = useState<string | null>(null)
  const exportMutation = useMutation({
    mutationFn: fetchQuizResultsCsv,
    onSuccess: blob => { setExportError(null); downloadBlob(blob, 'quiz-ergebnisse.csv') },
    onError: err => setExportError(quizErrorMessage(err)),
  })

  const questionsById = useMemo(() => {
    const map = new Map<string, QuizAdminQuestion>()
    for (const s of stations) for (const q of s.questions) map.set(q.id, q)
    return map
  }, [stations])

  if (analytics.isLoading) return <p className="text-[14px] text-muted">Lade Auswertung…</p>
  if (analytics.error) return <ErrorBox>Auswertung konnte nicht geladen werden: {quizErrorMessage(analytics.error)}</ErrorBox>
  const data = analytics.data as QuizAnalytics

  const kpis = [
    { label: 'Teilnehmende', value: formatNumber(data.participants) },
    { label: 'Gruppen', value: formatNumber(data.groups) },
    { label: 'Antworten', value: formatNumber(data.totalAnswers) },
    { label: 'Ø Punkte', value: formatNumber(data.avgPoints) },
    { label: 'Ø Stationen', value: formatNumber(data.avgCompletedStations) },
  ]
  const answersByStation = new Map<string, number>()
  for (const q of data.questions) answersByStation.set(q.stationId, (answersByStation.get(q.stationId) ?? 0) + q.answers)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">Gesperrte Nutzende werden nicht mitgezählt.</p>
        <div className="flex gap-2">
          <button type="button" className={secondaryButtonClass} onClick={() => analytics.refetch()} disabled={analytics.isFetching}>
            {analytics.isFetching ? 'Aktualisiere…' : 'Aktualisieren'}
          </button>
          <button type="button" className={primaryButtonClass} onClick={() => exportMutation.mutate()} disabled={exportMutation.isPending}>
            {exportMutation.isPending ? 'Exportiere…' : 'CSV exportieren'}
          </button>
        </div>
      </div>
      {exportError && <ErrorBox>CSV-Export fehlgeschlagen: {exportError}</ErrorBox>}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map(k => (
          <div key={k.label} className="rounded-xl border border-hairline bg-surface p-4">
            <dt className="text-[12px] text-muted">{k.label}</dt>
            <dd className="mt-1 text-[26px] font-medium tabular-nums text-ink">{k.value}</dd>
          </div>
        ))}
      </dl>

      <div className={cardClass}>
        <p className={sectionLabelClass}>Stationen</p>
        {data.stations.length === 0 ? (
          <p className="text-[14px] text-muted">Keine Stationen.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-[14px]">
              <thead className="border-b border-hairline text-[12px] text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Station</th>
                  <th className="px-3 py-2 text-right font-medium">Freigeschaltet</th>
                  <th className="px-3 py-2 text-right font-medium">Abgeschlossen</th>
                  <th className="py-2 pl-3 text-right font-medium">Richtig-Quote</th>
                </tr>
              </thead>
              <tbody>
                {data.stations.map(s => (
                  <tr key={s.id} className="border-b border-hairline-soft last:border-b-0">
                    <td className="py-2 pr-3 text-ink">{s.name}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.unlocks}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.completions}</td>
                    <td className="py-2 pl-3 text-right tabular-nums">{formatRate(s.correctRate, answersByStation.get(s.id) ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={cardClass}>
        <p className={sectionLabelClass}>Am häufigsten falsch beantwortet</p>
        {data.questions.length === 0 && <p className="text-[14px] text-muted">Keine Fragen.</p>}
        <ol className="space-y-4">
          {sortQuestionsByDifficulty(data.questions).map(q => {
            const meta = questionsById.get(q.id)
            const total = q.optionCounts.reduce((a, b) => a + b, 0)
            return (
              <li key={q.id} className="rounded-lg border border-hairline p-3 md:p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="min-w-0 flex-1 text-[15px] font-medium text-ink">{q.question}</p>
                  <span className="text-[13px] tabular-nums text-muted">
                    {formatRate(q.correctRate, q.answers)} richtig · {q.answers} {q.answers === 1 ? 'Antwort' : 'Antworten'}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-muted">{q.stationName}</p>
                <ul className="mt-3 space-y-1.5">
                  {q.optionCounts.map((count, i) => {
                    const correct = meta?.correctIndex === i
                    const share = total > 0 ? count / total : 0
                    return (
                      <li key={i} className="text-[13px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className={correct ? 'font-medium text-[#188918]' : 'text-body'}>
                            {OPTION_LETTERS[i]}. {meta?.options[i] ?? `Antwort ${OPTION_LETTERS[i]}`}
                            {correct && ' ✓ richtig'}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted">{count} ({Math.round(share * 100)} %)</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-band" aria-hidden="true">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${share * 100}%`, backgroundColor: correct ? '#188918' : '#dc2626' }}
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
