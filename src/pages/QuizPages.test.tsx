import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { makeUser } from '../test/fixtures'

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ appUser: makeUser('admin') }) }))
const { adminStation } = vi.hoisted(() => ({ adminStation: {
  id: 's1', name: 'Petersdom', description: null, lat: 41.9022, lng: 12.4539, radiusMeters: 75, sortOrder: 10, active: true, manualUnlock: false,
  questions: [{ id: 'q1', stationId: 's1', question: 'Frage?', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: null, basePoints: 100, sortOrder: 10, active: true }],
} }))
vi.mock('../api/quiz', async importOriginal => ({
  ...(await importOriginal<typeof import('../api/quiz')>()),
  fetchQuizAdminStations: vi.fn().mockResolvedValue([adminStation]),
  fetchQuizStations: vi.fn().mockResolvedValue([{ ...adminStation, questionCount: 1, unlocked: false, answeredCount: 0, completed: false, points: 0 }]),
  fetchQuizLeaderboard: vi.fn().mockResolvedValue({ participants: [], groups: [], me: null }),
  fetchQuizAnalytics: vi.fn().mockResolvedValue({
    participants: 1, groups: 0, totalAnswers: 1, avgPoints: 100, avgCompletedStations: 1,
    stations: [{ id: 's1', name: 'Petersdom', unlocks: 1, completions: 1, correctRate: 1 }],
    questions: [{ id: 'q1', stationId: 's1', stationName: 'Petersdom', question: 'Frage?', answers: 1, correctRate: 1, optionCounts: [0, 1, 0, 0] }],
  }),
}))

import { QuizAdminPage } from './QuizAdminPage'
import { QuizPlayPage } from './QuizPlayPage'

const wrap = (ui: React.ReactNode) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
)

describe('Quiz-Seiten', () => {
  it('Admin: alle Tabs rendern', async () => {
    wrap(<QuizAdminPage />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /^1\. Petersdom/ }))
    expect(screen.getByRole('form', { name: 'Station bearbeiten' })).toBeInTheDocument()
    expect(screen.getByText(/Frage\?/)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Live' }))
    expect(await screen.findByRole('switch', { name: 'Petersdom manuell freigeben' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rangliste zurücksetzen' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Auswertung' }))
    expect(await screen.findByText('Am häufigsten falsch beantwortet')).toBeInTheDocument()
    expect(screen.getByText(/✓ richtig/)).toBeInTheDocument()
  })

  it('Spielen: Simulator springt zur Station', async () => {
    wrap(<QuizPlayPage />)
    const user = userEvent.setup()
    expect(await screen.findByText('Gesperrt', { selector: 'li span' })).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'GPS-Simulator' }))
    await user.click(screen.getByRole('button', { name: 'Zu Petersdom springen' }))
    expect(screen.getByText('In Reichweite', { selector: 'li span' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Starten' })).toBeEnabled()
  })
})
