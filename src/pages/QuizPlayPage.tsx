import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchQuizLeaderboard, fetchQuizStations, quizErrorMessage, quizKeys, type QuizPosition, type QuizStation } from '../api/quiz'
import { useAuth } from '../context/AuthContext'
import {
  canPlayStation,
  distanceToStation,
  formatDistance,
  getStationStatus,
  STATUS_COLORS,
  STATUS_LABELS,
  type QuizStationStatus,
} from '../lib/quizStatus'
import { QuizMap, type QuizMapMarker } from '../components/quiz/QuizMap'
import { QuizPlayer } from '../components/quiz/QuizPlayer'
import { QuizLeaderboardView, SegmentedTabs } from '../components/quiz/QuizLeaderboardView'
import { useGeolocation, type GeolocationStatus } from '../components/quiz/useGeolocation'
import { Badge, cardClass, ErrorBox, primaryButtonClass, sectionLabelClass, Toggle } from '../components/quiz/ui'

type Tab = 'tour' | 'leaderboard'
type SimulatedPosition = QuizPosition & { label: string }

/** Position außerhalb aller Geofences, um „Gesperrt" zu testen. */
const OUTSIDE_POSITION: SimulatedPosition = { lat: 41.90107, lng: 12.50163, accuracy: null, label: 'Außerhalb (Roma Termini)' }

const GPS_STATUS_TEXT: Record<GeolocationStatus, string> = {
  unsupported: 'Dein Browser unterstützt keine Standortbestimmung. Nutze den GPS-Simulator.',
  waiting: 'Standort wird ermittelt… (Freigabe im Browser erlauben)',
  active: 'Standort aktiv',
  denied: 'Standortzugriff verweigert. Erlaube ihn in den Browser-Einstellungen oder nutze den GPS-Simulator.',
  error: 'Standort derzeit nicht verfügbar.',
}

export function QuizPlayPage() {
  const { appUser } = useAuth()
  const [tab, setTab] = useState<Tab>('tour')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [simEnabled, setSimEnabled] = useState(false)
  const [simPosition, setSimPosition] = useState<SimulatedPosition | null>(null)

  const gps = useGeolocation(!simEnabled)
  const position: QuizPosition | null = simEnabled ? simPosition : gps.position

  const stationsQuery = useQuery({ queryKey: quizKeys.stations, queryFn: fetchQuizStations })
  const leaderboard = useQuery({
    queryKey: quizKeys.leaderboard,
    queryFn: fetchQuizLeaderboard,
    refetchInterval: tab === 'leaderboard' ? 15_000 : false,
  })

  const stations = useMemo(() => stationsQuery.data ?? [], [stationsQuery.data])
  const statuses = useMemo(() => {
    const map: Record<string, QuizStationStatus> = {}
    for (const s of stations) map[s.id] = getStationStatus(s, position)
    return map
  }, [stations, position])

  const playing = stations.find(s => s.id === playingId) ?? null
  const completedCount = stations.filter(s => s.completed).length
  const myPoints = stations.reduce((sum, s) => sum + s.points, 0)
  const myRank = leaderboard.data?.me?.rank

  const markers: QuizMapMarker[] = stations.map(s => ({
    id: s.id,
    name: `${s.name} – ${STATUS_LABELS[statuses[s.id]]}`,
    lat: s.lat,
    lng: s.lng,
    radiusMeters: s.radiusMeters,
    color: STATUS_COLORS[statuses[s.id]],
  }))

  return (
    <div className="max-w-6xl p-4 md:p-8">
      <div className="mb-6">
        <h2 className="font-display text-[32px] text-ink" style={{ fontWeight: 500 }}>Quiz spielen</h2>
        <p className="mt-0.5 text-[13px] tracking-[0.16px] text-muted">
          {completedCount} von {stations.length} Stationen · {myPoints} Punkte{myRank ? ` · Platz ${myRank}` : ''}
        </p>
      </div>

      <div className="mb-4">
        <SegmentedTabs
          label="Ansicht"
          value={tab}
          onChange={setTab}
          options={[{ value: 'tour', label: 'Tour' }, { value: 'leaderboard', label: 'Rangliste' }]}
        />
      </div>

      {tab === 'leaderboard' ? (
        <div className={cardClass}>
          <QuizLeaderboardView data={leaderboard.data} isLoading={leaderboard.isLoading} error={leaderboard.error} meUid={appUser?.uid} />
        </div>
      ) : (
        <div className="space-y-4">
          <div className={cardClass + ' space-y-3'}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink">GPS-Simulator</p>
                <p className="text-[12px] text-muted">
                  {simEnabled
                    ? simPosition ? `Virtuelle Position: ${simPosition.label}` : 'Wähle eine Station, um virtuell dorthin zu springen.'
                    : GPS_STATUS_TEXT[gps.status]
                      + (gps.status === 'active' && gps.position?.accuracy ? ` (± ${Math.round(gps.position.accuracy)} m)` : '')}
                </p>
              </div>
              <Toggle label="GPS-Simulator" checked={simEnabled} onChange={setSimEnabled} />
            </div>
            {simEnabled && (
              <div className="flex flex-wrap gap-2">
                {stations.map((s, i) => (
                  <SimChip
                    key={s.id}
                    active={simPosition?.label === s.name}
                    onClick={() => setSimPosition({ lat: s.lat, lng: s.lng, accuracy: null, label: s.name })}
                    ariaLabel={`Zu ${s.name} springen`}
                  >
                    {i + 1}. {s.name}
                  </SimChip>
                ))}
                <SimChip active={simPosition?.label === OUTSIDE_POSITION.label} onClick={() => setSimPosition(OUTSIDE_POSITION)}>
                  Außerhalb
                </SimChip>
              </div>
            )}
          </div>

          {stationsQuery.error && <ErrorBox>Stationen konnten nicht geladen werden: {quizErrorMessage(stationsQuery.error)}</ErrorBox>}

          <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="space-y-2">
              <QuizMap
                markers={markers}
                selectedId={selectedId}
                onMarkerClick={setSelectedId}
                onMapClick={simEnabled ? (lat, lng) => setSimPosition({ lat, lng, accuracy: null, label: 'Kartenpunkt' }) : undefined}
                position={position}
                className="h-[320px] md:h-[460px]"
              />
              <div className="flex flex-wrap gap-2 text-[12px]">
                {(Object.keys(STATUS_LABELS) as QuizStationStatus[]).map(status => (
                  <Badge key={status} color={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</Badge>
                ))}
                {simEnabled && <span className="text-muted">Tipp: Auf die Karte klicken setzt die virtuelle Position.</span>}
              </div>
            </div>

            <div>
              <p className={sectionLabelClass}>Stationen</p>
              {stationsQuery.isLoading && <p className="text-[14px] text-muted">Lade…</p>}
              {!stationsQuery.isLoading && stations.length === 0 && (
                <p className="text-[14px] text-muted">Derzeit sind keine Quiz-Stationen aktiv.</p>
              )}
              <ul className="space-y-2">
                {stations.map((s, i) => (
                  <StationRow
                    key={s.id}
                    index={i}
                    station={s}
                    status={statuses[s.id]}
                    distance={distanceToStation(s, position)}
                    selected={s.id === selectedId}
                    onSelect={() => setSelectedId(s.id)}
                    onPlay={() => { setSelectedId(s.id); setPlayingId(s.id) }}
                  />
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {playing && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Quiz: ${playing.name}`}>
          <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-xl sm:rounded-2xl sm:pb-5">
            <QuizPlayer key={playing.id} station={playing} position={position} onClose={() => setPlayingId(null)} />
          </div>
        </div>
      )}
    </div>
  )
}

function SimChip({ active, onClick, children, ariaLabel }: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  ariaLabel?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      className={`min-h-9 rounded-pill border px-3 py-1.5 text-[13px] font-medium transition-colors ${
        active ? 'border-primary bg-primary text-on-primary' : 'border-hairline-strong bg-surface text-ink hover:bg-band'
      }`}
    >
      {children}
    </button>
  )
}

function StationRow({ index, station, status, distance, selected, onSelect, onPlay }: {
  index: number
  station: QuizStation
  status: QuizStationStatus
  distance: number | null
  selected: boolean
  onSelect: () => void
  onPlay: () => void
}) {
  const playable = canPlayStation(status)
  return (
    <li className={`rounded-xl border bg-surface ${selected ? 'border-primary' : 'border-hairline'}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <button type="button" onClick={onSelect} className="min-w-0 flex-1 text-left">
          <span className="block truncate text-[15px] font-medium text-ink">{index + 1}. {station.name}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
            <Badge color={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</Badge>
            <span>{station.answeredCount}/{station.questionCount} Fragen</span>
            {station.points > 0 && <span>· {station.points} Punkte</span>}
            {distance !== null && <span>· {formatDistance(distance)}</span>}
          </span>
        </button>
        {status === 'completed' ? (
          <button type="button" onClick={onPlay} className="min-h-10 shrink-0 px-3 text-[13px] text-muted hover:text-ink">Ansehen</button>
        ) : (
          <button type="button" onClick={onPlay} disabled={!playable} className={primaryButtonClass + ' shrink-0'}>
            {status === 'open' ? 'Weiter' : 'Starten'}
          </button>
        )}
      </div>
    </li>
  )
}
