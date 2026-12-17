import { useState } from 'react'
import type { QuizLeaderboard } from '../../api/quiz'
import { formatDuration } from '../../lib/quizStatus'

type Mode = 'participants' | 'groups'

export function SegmentedTabs<T extends string>({ value, options, onChange, label }: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-pill bg-band p-1">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-9 rounded-pill px-4 text-[14px] font-medium transition-colors ${
            option.value === value ? 'bg-surface text-ink shadow-sm' : 'text-ink-nav hover:text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function QuizLeaderboardView({ data, isLoading, error, meUid }: {
  data: QuizLeaderboard | undefined
  isLoading: boolean
  error: unknown
  /** Eigene uid, um die eigene Zeile hervorzuheben (und „Dein Platz" außerhalb der Top 100 zu zeigen). */
  meUid?: string | null
}) {
  const [mode, setMode] = useState<Mode>('participants')
  const participants = data?.participants ?? []
  const groups = data?.groups ?? []
  const me = data?.me ?? null
  const meOutsideList = !!me && meUid != null && !participants.some(p => p.uid === me.uid)

  return (
    <div className="space-y-3">
      <SegmentedTabs
        label="Ranglisten-Ansicht"
        value={mode}
        onChange={setMode}
        options={[{ value: 'participants', label: 'Personen' }, { value: 'groups', label: 'Gruppen' }]}
      />
      {error ? (
        <p role="alert" className="rounded-lg border border-red-100 bg-red-50 p-3 text-[13px] text-[#dc2626]">
          Rangliste konnte nicht geladen werden: {(error as Error).message}
        </p>
      ) : isLoading ? (
        <p className="text-[14px] text-muted">Lade Rangliste…</p>
      ) : mode === 'participants' ? (
        participants.length === 0 ? (
          <p className="text-[14px] text-muted">Noch niemand hat mitgespielt.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
            <table className="w-full min-w-[520px] text-left text-[14px]">
              <thead className="border-b border-hairline text-[12px] text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Gruppe</th>
                  <th className="px-3 py-2 text-right font-medium">Punkte</th>
                  <th className="px-3 py-2 text-right font-medium">Stationen</th>
                  <th className="px-3 py-2 text-right font-medium">Richtig</th>
                  <th className="px-3 py-2 text-right font-medium">Zeit</th>
                </tr>
              </thead>
              <tbody>
                {[...participants, ...(meOutsideList && me ? [me] : [])].map((p, i) => (
                  <tr
                    key={`${p.uid}-${i}`}
                    className={`border-b border-hairline-soft last:border-b-0 ${p.uid === meUid ? 'bg-band-blue font-medium' : ''} ${
                      meOutsideList && i === participants.length ? 'border-t-2 border-t-hairline-strong' : ''
                    }`}
                  >
                    <td className="px-3 py-2 tabular-nums text-muted">{p.rank}</td>
                    <td className="px-3 py-2 text-ink">{p.name}{p.uid === meUid ? ' (du)' : ''}</td>
                    <td className="px-3 py-2 text-body">{p.groupName ?? '–'}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-ink">{p.points}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.completedStations}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.correctAnswers}/{p.totalAnswers}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-muted">{formatDuration(p.totalSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : groups.length === 0 ? (
        <p className="text-[14px] text-muted">Noch keine Gruppen in der Wertung.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
          <table className="w-full min-w-[480px] text-left text-[14px]">
            <thead className="border-b border-hairline text-[12px] text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">#</th>
                <th className="px-3 py-2 font-medium">Gruppe</th>
                <th className="px-3 py-2 text-right font-medium">Punkte</th>
                <th className="px-3 py-2 text-right font-medium">Personen</th>
                <th className="px-3 py-2 text-right font-medium">Stationen</th>
                <th className="px-3 py-2 text-right font-medium">Richtig</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(g => (
                <tr key={g.groupId} className="border-b border-hairline-soft last:border-b-0">
                  <td className="px-3 py-2 tabular-nums text-muted">{g.rank}</td>
                  <td className="px-3 py-2 text-ink">{g.groupName}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-ink">{g.points}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{g.participants}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{g.completedStations}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{g.correctAnswers}/{g.totalAnswers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
