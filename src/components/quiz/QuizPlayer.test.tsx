import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/api'
import type { QuizStation } from '../../api/quiz'

const unlockQuizStation = vi.fn()
const submitQuizAnswer = vi.fn()
vi.mock('../../api/quiz', async importOriginal => ({
  ...(await importOriginal<typeof import('../../api/quiz')>()),
  unlockQuizStation: (...a: unknown[]) => unlockQuizStation(...a),
  submitQuizAnswer: (...a: unknown[]) => submitQuizAnswer(...a),
}))

import { QuizPlayer } from './QuizPlayer'

const station: QuizStation = {
  id: 's1', name: 'Petersdom', description: null, lat: 41.9022, lng: 12.4539, radiusMeters: 75, sortOrder: 10,
  manualUnlock: false, questionCount: 2, unlocked: false, answeredCount: 0, completed: false, points: 0,
}

const questions = [
  { id: 'q1', question: 'Erste Frage?', options: ['A1', 'B1', 'C1', 'D1'], sortOrder: 10, basePoints: 100, answer: null },
  { id: 'q2', question: 'Zweite Frage?', options: ['A2', 'B2', 'C2', 'D2'], sortOrder: 20, basePoints: 100, answer: null },
]

function renderPlayer(position: { lat: number; lng: number; accuracy?: number | null } | null, s = station) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <QuizPlayer station={s} position={position} onClose={vi.fn()} />
    </QueryClientProvider>,
  )
}

describe('QuizPlayer', () => {
  beforeEach(() => { unlockQuizStation.mockReset(); submitQuizAnswer.mockReset() })

  it('schaltet mit der Position frei, zeigt Feedback mit Zeitbonus und geht zur nächsten Frage', async () => {
    unlockQuizStation.mockResolvedValue({ station: { ...station, unlocked: true }, questions })
    submitQuizAnswer.mockResolvedValue({
      selectedIndex: 1, correct: true, correctIndex: 1, explanation: 'Weil es so ist.', points: 140, timeBonus: 40,
      station: { ...station, unlocked: true, answeredCount: 1 },
    })
    renderPlayer({ lat: 41.9022, lng: 12.4539, accuracy: 8 })
    expect(await screen.findByText('Erste Frage?')).toBeInTheDocument()
    expect(unlockQuizStation).toHaveBeenCalledTimes(1)
    expect(unlockQuizStation).toHaveBeenCalledWith('s1', { lat: 41.9022, lng: 12.4539, accuracy: 8 })

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Antwort B: B1' }))
    expect(await screen.findByText('Richtig! +140 Punkte')).toBeInTheDocument()
    expect(submitQuizAnswer).toHaveBeenCalledWith('q1', 1)
    expect(screen.getByText('davon 40 Zeitbonus')).toBeInTheDocument()
    expect(screen.getByText('Weil es so ist.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Nächste Frage' }))
    expect(screen.getByText('Zweite Frage?')).toBeInTheDocument()
  })

  it('zeigt bei 403 die Entfernung aus der Server-Antwort', async () => {
    unlockQuizStation.mockRejectedValue(new ApiError('Zu weit entfernt', 403, { error: 'Zu weit entfernt', distance_meters: 250, radius_meters: 75 }))
    renderPlayer({ lat: 41.91, lng: 12.45 })
    expect(await screen.findByRole('alert')).toHaveTextContent('Du bist noch 250 m entfernt (Radius 75 m).')
  })

  it('wartet ohne Position, außer die Station ist manuell freigegeben', () => {
    renderPlayer(null)
    expect(screen.getByText('Warte auf deinen Standort …')).toBeInTheDocument()
    expect(unlockQuizStation).not.toHaveBeenCalled()
  })

  it('nutzt bei manueller Freigabe die Stationskoordinaten', async () => {
    unlockQuizStation.mockReturnValue(new Promise(() => {}))
    renderPlayer(null, { ...station, manualUnlock: true })
    await waitFor(() => expect(unlockQuizStation).toHaveBeenCalled())
    expect(unlockQuizStation).toHaveBeenCalledWith('s1', { lat: 41.9022, lng: 12.4539, accuracy: null })
  })
})
