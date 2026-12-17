import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('../lib/api', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
    put: (...a: unknown[]) => put(...a),
    delete: (...a: unknown[]) => del(...a),
  },
}))

import {
  answerErrorMessage,
  createQuizQuestion,
  createQuizStation,
  deleteQuizQuestion,
  deleteQuizStation,
  fetchQuizAdminStations,
  fetchQuizAnalytics,
  fetchQuizLeaderboard,
  fetchQuizResultsCsv,
  fetchQuizStations,
  resetQuizLeaderboard,
  submitQuizAnswer,
  unlockErrorMessage,
  unlockQuizStation,
  updateQuizQuestion,
  updateQuizStation,
} from './quiz'

const rawStation = (over: Record<string, unknown> = {}) => ({
  id: 's1', name: 'Petersdom', description: null, lat: 41.9022, lng: 12.4539, radius_meters: 75, sort_order: 10,
  manual_unlock: false, question_count: 2, unlocked: true, answered_count: 1, completed: false, points: 130, ...over,
})

const rawAdminQuestion = (over: Record<string, unknown> = {}) => ({
  id: 'q1', station_id: 's1', question: 'Wie hoch?', options: ['a', 'b', 'c', 'd'], correct_index: 2,
  explanation: 'Weil.', base_points: 100, sort_order: 10, active: true, created_at: 1, updated_at: 2, ...over,
})

const rawAdminStation = (over: Record<string, unknown> = {}) => ({
  id: 's1', name: 'Petersdom', description: 'Basilika', lat: 41.9, lng: 12.45, radius_meters: 80, sort_order: 10,
  active: true, manual_unlock: false, created_at: 1, updated_at: 2,
  questions: [rawAdminQuestion({ id: 'q2', sort_order: 20 }), rawAdminQuestion()], ...over,
})

describe('quiz API', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); put.mockReset(); del.mockReset() })

  it('lädt Stationen, mappt snake_case → camelCase und sortiert nach Reihenfolge', async () => {
    get.mockResolvedValue({ data: { stations: [rawStation({ id: 's2', sort_order: 20 }), rawStation()] } })
    const stations = await fetchQuizStations()
    expect(get).toHaveBeenCalledWith('/v1/quiz/stations')
    expect(stations.map(s => s.id)).toEqual(['s1', 's2'])
    expect(stations[0]).toEqual({
      id: 's1', name: 'Petersdom', description: null, lat: 41.9022, lng: 12.4539, radiusMeters: 75, sortOrder: 10,
      manualUnlock: false, questionCount: 2, unlocked: true, answeredCount: 1, completed: false, points: 130,
    })
  })

  it('schaltet frei (mit/ohne accuracy) und mappt Fragen inkl. Antwort', async () => {
    post.mockResolvedValue({
      data: {
        station: rawStation(),
        questions: [
          { id: 'q2', question: 'Zwei', options: ['a', 'b', 'c', 'd'], sort_order: 20, base_points: 100, answer: null },
          {
            id: 'q1', question: 'Eins', options: ['a', 'b', 'c', 'd'], sort_order: 10, base_points: 100,
            answer: { selected_index: 1, correct: true, correct_index: 1, explanation: null, points: 130, time_bonus: 30 },
          },
        ],
      },
    })
    const result = await unlockQuizStation('s 1', { lat: 1, lng: 2, accuracy: 12 })
    expect(post).toHaveBeenCalledWith('/v1/quiz/stations/s%201/unlock', { lat: 1, lng: 2, accuracy: 12 })
    expect(result.questions.map(q => q.id)).toEqual(['q1', 'q2'])
    expect(result.questions[0].answer).toEqual({
      selectedIndex: 1, correct: true, correctIndex: 1, explanation: null, points: 130, timeBonus: 30,
    })
    await unlockQuizStation('s1', { lat: 1, lng: 2, accuracy: null })
    expect(post).toHaveBeenLastCalledWith('/v1/quiz/stations/s1/unlock', { lat: 1, lng: 2 })
  })

  it('sendet Antworten als selected_index und mappt das Ergebnis', async () => {
    post.mockResolvedValue({
      data: { correct: false, correct_index: 3, explanation: 'Darum', points: 0, time_bonus: 0, station: rawStation({ completed: true }) },
    })
    const result = await submitQuizAnswer('q1', 0)
    expect(post).toHaveBeenCalledWith('/v1/quiz/questions/q1/answer', { selected_index: 0 })
    expect(result).toMatchObject({ selectedIndex: 0, correct: false, correctIndex: 3, explanation: 'Darum', points: 0, timeBonus: 0 })
    expect(result.station.completed).toBe(true)
  })

  it('mappt die Rangliste inkl. me außerhalb der Top 100', async () => {
    const p = { rank: 101, uid: 'me', name: 'Ich', group_id: null, group_name: null, points: 5, completed_stations: 0, correct_answers: 1, total_answers: 2, total_seconds: 30 }
    get.mockResolvedValue({
      data: {
        participants: [{ ...p, rank: 1, uid: 'a', name: 'Anna', group_id: 'g', group_name: 'Bus 1' }],
        groups: [{ rank: 1, group_id: 'g', group_name: 'Bus 1', points: 9, participants: 3, completed_stations: 2, correct_answers: 4, total_answers: 5 }],
        me: p,
      },
    })
    const board = await fetchQuizLeaderboard()
    expect(board.participants[0]).toEqual({
      rank: 1, uid: 'a', name: 'Anna', groupId: 'g', groupName: 'Bus 1', points: 5, completedStations: 0,
      correctAnswers: 1, totalAnswers: 2, totalSeconds: 30,
    })
    expect(board.groups[0]).toEqual({
      rank: 1, groupId: 'g', groupName: 'Bus 1', points: 9, participants: 3, completedStations: 2, correctAnswers: 4, totalAnswers: 5,
    })
    expect(board.me?.rank).toBe(101)
  })

  it('lädt Admin-Stationen mit sortierten Fragen', async () => {
    get.mockResolvedValue({ data: { stations: [rawAdminStation({ manual_unlock: 1, active: 0 })] } })
    const [station] = await fetchQuizAdminStations()
    expect(get).toHaveBeenCalledWith('/v1/quiz/admin/stations')
    expect(station).toMatchObject({ radiusMeters: 80, sortOrder: 10, active: false, manualUnlock: true, description: 'Basilika' })
    expect(station.questions.map(q => q.id)).toEqual(['q1', 'q2'])
    expect(station.questions[0]).toEqual({
      id: 'q1', stationId: 's1', question: 'Wie hoch?', options: ['a', 'b', 'c', 'd'], correctIndex: 2,
      explanation: 'Weil.', basePoints: 100, sortOrder: 10, active: true,
    })
  })

  it('legt Stationen an (201 mit vollem Objekt) und aktualisiert partiell', async () => {
    post.mockResolvedValue({ status: 201, data: rawAdminStation({ id: 'new' }) })
    const created = await createQuizStation({
      name: 'Neu', description: null, lat: 41, lng: 12, radiusMeters: 50, sortOrder: 30, active: true, manualUnlock: false,
    })
    expect(post).toHaveBeenCalledWith('/v1/quiz/admin/stations', {
      name: 'Neu', description: null, lat: 41, lng: 12, radius_meters: 50, sort_order: 30, active: true, manual_unlock: false,
    })
    expect(created.id).toBe('new')

    put.mockResolvedValue({ data: rawAdminStation({ manual_unlock: true }) })
    const updated = await updateQuizStation('s1', { manualUnlock: true })
    expect(put).toHaveBeenCalledWith('/v1/quiz/admin/stations/s1', { manual_unlock: true })
    expect(updated.manualUnlock).toBe(true)

    del.mockResolvedValue({ data: { success: true } })
    expect(await deleteQuizStation('s1')).toBeUndefined()
    expect(del).toHaveBeenCalledWith('/v1/quiz/admin/stations/s1')
  })

  it('legt Fragen an, aktualisiert partiell und löscht', async () => {
    post.mockResolvedValue({ status: 201, data: rawAdminQuestion({ id: 'qn' }) })
    const created = await createQuizQuestion('s1', {
      question: 'F?', options: ['a', 'b', 'c', 'd'], correctIndex: 2, explanation: null, basePoints: 100, sortOrder: 10, active: true,
    })
    expect(post).toHaveBeenCalledWith('/v1/quiz/admin/stations/s1/questions', {
      question: 'F?', options: ['a', 'b', 'c', 'd'], correct_index: 2, explanation: null, base_points: 100, sort_order: 10, active: true,
    })
    expect(created.id).toBe('qn')
    put.mockResolvedValue({ data: rawAdminQuestion({ base_points: 200 }) })
    expect((await updateQuizQuestion('q1', { basePoints: 200 })).basePoints).toBe(200)
    expect(put).toHaveBeenCalledWith('/v1/quiz/admin/questions/q1', { base_points: 200 })
    del.mockResolvedValue({ data: { success: true } })
    await deleteQuizQuestion('q1')
    expect(del).toHaveBeenCalledWith('/v1/quiz/admin/questions/q1')
  })

  it('setzt die Rangliste zurück', async () => {
    post.mockResolvedValue({ data: { success: true } })
    await resetQuizLeaderboard()
    expect(post).toHaveBeenCalledWith('/v1/quiz/admin/reset', {})
  })

  it('mappt die Auswertung (correct_rate als Anteil, fehlende Werte als 0)', async () => {
    get.mockResolvedValue({
      data: {
        participants: 3, groups: 1, total_answers: 7, avg_points: 120.5, avg_completed_stations: 1.33,
        stations: [{ id: 's1', name: 'Petersdom', unlocks: 3, completions: 2, correct_rate: 0.67 }],
        questions: [{ id: 'q1', station_id: 's1', station_name: 'Petersdom', question: 'F?', answers: 0, correct_rate: 0, option_counts: [1, 2] }],
      },
    })
    const a = await fetchQuizAnalytics()
    expect(get).toHaveBeenCalledWith('/v1/quiz/admin/analytics')
    expect(a).toEqual({
      participants: 3, groups: 1, totalAnswers: 7, avgPoints: 120.5, avgCompletedStations: 1.33,
      stations: [{ id: 's1', name: 'Petersdom', unlocks: 3, completions: 2, correctRate: 0.67 }],
      questions: [{ id: 'q1', stationId: 's1', stationName: 'Petersdom', question: 'F?', answers: 0, correctRate: 0, optionCounts: [1, 2, 0, 0] }],
    })
  })

  it('lädt den CSV-Export als Blob', async () => {
    const blob = new Blob(['﻿Rang;Name'], { type: 'text/csv' })
    get.mockResolvedValue({ data: blob })
    expect(await fetchQuizResultsCsv()).toBe(blob)
    expect(get).toHaveBeenCalledWith('/v1/quiz/admin/export.csv', { responseType: 'blob' })
  })

  it('formuliert Fehlermeldungen für Freischalten und Antworten', () => {
    expect(unlockErrorMessage(new ApiError('Zu weit entfernt', 403, { error: 'Zu weit entfernt', distance_meters: 312.4, radius_meters: 75 })))
      .toBe('Du bist noch 312 m entfernt (Radius 75 m). Geh näher an die Station heran.')
    expect(unlockErrorMessage(new ApiError('Station nicht gefunden', 404))).toMatch(/nicht aktiv/)
    expect(unlockErrorMessage(new Error('Netzwerk'))).toMatch(/Verbindung/)
    expect(answerErrorMessage(new ApiError('x', 409))).toMatch(/bereits beantwortet/)
    expect(answerErrorMessage(new ApiError('x', 500))).toMatch(/erneut/)
  })
})
