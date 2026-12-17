import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  answerErrorMessage,
  quizKeys,
  submitQuizAnswer,
  unlockErrorMessage,
  unlockQuizStation,
  type QuizPosition,
  type QuizQuestion,
  type QuizStation,
} from '../../api/quiz'
import { ErrorBox, primaryButtonClass, secondaryButtonClass } from './ui'

const OPTION_LETTERS = ['A', 'B', 'C', 'D']

export function QuizPlayer({ station, position, onClose }: {
  station: QuizStation
  position: QuizPosition | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null)
  const [index, setIndex] = useState(0)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const startedRef = useRef(false)

  const refreshQuiz = () => {
    queryClient.invalidateQueries({ queryKey: quizKeys.stations })
    queryClient.invalidateQueries({ queryKey: quizKeys.leaderboard })
  }

  const unlock = useMutation({
    mutationFn: (pos: QuizPosition) => unlockQuizStation(station.id, pos),
    onSuccess: ({ questions: loaded }) => {
      setQuestions(loaded)
      const firstOpen = loaded.findIndex(q => !q.answer)
      setIndex(firstOpen === -1 ? Math.max(loaded.length - 1, 0) : firstOpen)
      refreshQuiz()
    },
  })

  const submit = useMutation({
    mutationFn: ({ questionId, selectedIndex }: { questionId: string; selectedIndex: number }) =>
      submitQuizAnswer(questionId, selectedIndex),
    onSuccess: (result, { questionId, selectedIndex }) => {
      const answer = {
        selectedIndex,
        correct: result.correct,
        correctIndex: result.correctIndex,
        explanation: result.explanation,
        points: result.points,
        timeBonus: result.timeBonus,
      }
      setQuestions(prev => prev?.map(q => (q.id === questionId ? { ...q, answer } : q)) ?? prev)
      refreshQuiz()
    },
    onError: error => setSubmitError(answerErrorMessage(error)),
  })

  // Einmal beim Öffnen freischalten. Bereits freigeschaltete oder manuell freigegebene
  // Stationen brauchen keinen Standort – dann die Stationskoordinaten senden.
  const fallback = station.unlocked || station.manualUnlock ? { lat: station.lat, lng: station.lng, accuracy: null } : null
  const startPosition = position ?? fallback
  useEffect(() => {
    if (startedRef.current || !startPosition) return
    startedRef.current = true
    unlock.mutate(startPosition)
    // Nur einmal, sobald eine Position bekannt ist – spätere GPS-Updates schalten nicht erneut frei.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startPosition !== null])

  function retryUnlock() {
    if (startPosition) unlock.mutate(startPosition)
  }

  function answer(question: QuizQuestion, selectedIndex: number) {
    if (question.answer || submit.isPending) return
    setSubmitError(null)
    submit.mutate({ questionId: question.id, selectedIndex })
  }

  const current = questions?.[index] ?? null
  const isLast = questions ? index >= questions.length - 1 : true
  const allAnswered = questions?.every(q => q.answer) ?? false
  const stationPoints = (questions ?? []).reduce((sum, q) => sum + (q.answer?.points ?? 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.6px] text-primary">Quiz-Station</p>
          <h3 className="mt-0.5 text-[22px] font-medium text-ink">{station.name}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Quiz schließen"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-band hover:text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      {!startPosition ? (
        <p className="text-[15px] text-muted">Warte auf deinen Standort …</p>
      ) : unlock.isError ? (
        <div className="space-y-3">
          <ErrorBox>{unlockErrorMessage(unlock.error)}</ErrorBox>
          <button type="button" onClick={retryUnlock} className={secondaryButtonClass} disabled={unlock.isPending}>
            Erneut versuchen
          </button>
        </div>
      ) : !questions ? (
        <p className="text-[15px] text-muted">Station wird geladen…</p>
      ) : questions.length === 0 ? (
        <p className="text-[15px] text-muted">Für diese Station gibt es noch keine Fragen.</p>
      ) : current ? (
        <>
          {station.description && <p className="text-[14px] leading-relaxed text-body">{station.description}</p>}
          <div className="flex items-center gap-1.5" aria-label={`Frage ${index + 1} von ${questions.length}`}>
            {questions.map((q, i) => (
              <span
                key={q.id}
                className={`h-2.5 w-2.5 rounded-full ${i === index ? 'ring-2 ring-primary ring-offset-1' : ''} ${
                  q.answer ? (q.answer.correct ? 'bg-[#188918]' : 'bg-[#dc2626]') : 'bg-band'
                }`}
              />
            ))}
            <span className="ml-2 text-[13px] text-muted">Frage {index + 1} von {questions.length}</span>
          </div>

          <p className="text-[18px] font-medium leading-snug text-ink">{current.question}</p>

          <div className="grid gap-2">
            {current.options.map((option, i) => {
              const a = current.answer
              const tone = a ? (a.correctIndex === i ? 'correct' : a.selectedIndex === i ? 'wrong' : 'dim') : 'idle'
              return (
                <button
                  key={`${current.id}-${i}`}
                  type="button"
                  onClick={() => answer(current, i)}
                  disabled={!!a || submit.isPending}
                  aria-label={`Antwort ${OPTION_LETTERS[i]}: ${option}`}
                  aria-pressed={a?.selectedIndex === i}
                  className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-[15px] transition-colors ${
                    tone === 'correct'
                      ? 'border-[#188918] bg-[#188918]/10 text-ink'
                      : tone === 'wrong'
                        ? 'border-[#dc2626] bg-[#dc2626]/10 text-ink'
                        : tone === 'dim'
                          ? 'border-hairline text-muted opacity-70'
                          : 'border-hairline-strong bg-surface text-ink hover:border-primary hover:bg-band-blue'
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${
                      tone === 'correct' ? 'bg-[#188918] text-white' : tone === 'wrong' ? 'bg-[#dc2626] text-white' : 'bg-band text-ink-nav'
                    }`}
                  >
                    {OPTION_LETTERS[i]}
                  </span>
                  <span className="flex-1">{option}</span>
                  {tone === 'correct' && <span aria-hidden="true" className="text-[#188918]">✓</span>}
                  {tone === 'wrong' && <span aria-hidden="true" className="text-[#dc2626]">✗</span>}
                </button>
              )
            })}
          </div>

          {submit.isPending && <p className="text-[13px] text-muted">Antwort wird gesendet…</p>}
          {submitError && <ErrorBox>{submitError}</ErrorBox>}

          {current.answer && (
            <div
              aria-live="polite"
              className={`rounded-xl border p-4 ${current.answer.correct ? 'border-[#188918]/40 bg-[#188918]/5' : 'border-[#dc2626]/40 bg-[#dc2626]/5'}`}
            >
              <p className={`text-[16px] font-semibold ${current.answer.correct ? 'text-[#188918]' : 'text-[#dc2626]'}`}>
                {current.answer.correct ? `Richtig! +${current.answer.points} Punkte` : 'Leider falsch – 0 Punkte'}
              </p>
              {current.answer.correct && current.answer.timeBonus > 0 && (
                <p className="mt-0.5 text-[13px] text-muted">davon {current.answer.timeBonus} Zeitbonus</p>
              )}
              {current.answer.explanation && <p className="mt-2 text-[14px] leading-relaxed text-body">{current.answer.explanation}</p>}
            </div>
          )}

          {current.answer && (isLast || allAnswered ? (
            <div className="space-y-3 rounded-xl bg-band-blue p-4 text-center">
              <p className="text-[16px] font-medium text-ink">
                Station {allAnswered ? 'abgeschlossen' : 'fast geschafft'}: {stationPoints} Punkte
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {!allAnswered && (
                  <button type="button" className={secondaryButtonClass} onClick={() => setIndex(questions.findIndex(q => !q.answer))}>
                    Offene Frage beantworten
                  </button>
                )}
                <button type="button" className={primaryButtonClass} onClick={onClose}>Zurück zur Tour</button>
              </div>
            </div>
          ) : (
            <button type="button" className={primaryButtonClass} onClick={() => setIndex(index + 1)}>Nächste Frage</button>
          ))}
        </>
      ) : null}
    </div>
  )
}
