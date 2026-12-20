import { apiClient, ApiError } from '../lib/api'

/**
 * Backend-Vertrag der Quiz-Tour Rom (Worker: routes/quiz.ts, alles unter /v1/quiz, JSON in snake_case):
 *
 * Teilnehmende (jede angemeldete Person):
 *   GET  /stations                    -> { stations: StationSummary[] }        (nur aktive)
 *   POST /stations/:id/unlock         -> { station, questions }                (Body: { lat, lng, accuracy? })
 *                                        403 { error, distance_meters, radius_meters } außerhalb des Radius
 *   POST /questions/:id/answer        -> { correct, correct_index, explanation, points, time_bonus, station }
 *                                        403 nicht freigeschaltet, 409 schon beantwortet
 *   GET  /leaderboard                 -> { participants, groups, me }           (je Top 100; `me` ggf. außerhalb)
 *
 * Verwaltung (admin + miniteam, Reset nur admin):
 *   GET    /admin/stations                 -> { stations: AdminStation[] }   (inkl. inaktiver, mit Fragen)
 *   POST   /admin/stations                 -> 201 AdminStation
 *   PUT    /admin/stations/:id             -> AdminStation                   (partiell)
 *   DELETE /admin/stations/:id             -> { success: true }              (inkl. Fragen, Antworten, Freischaltungen)
 *   POST   /admin/stations/:id/questions   -> 201 AdminQuestion
 *   PUT    /admin/questions/:id            -> AdminQuestion                  (partiell)
 *   DELETE /admin/questions/:id            -> { success: true }
 *   POST   /admin/reset                    -> { success: true }              (nur admin)
 *   GET    /admin/analytics                -> Analytics (correct_rate als Anteil 0..1, 0 ohne Antworten)
 *   GET    /admin/export.csv               -> text/csv (`;`-getrennt, mit BOM)
 */

/** Query-Keys; alles unter ['quiz'], damit nach Änderungen ein Invalidate genügt. */
export const quizKeys = {
  stations: ['quiz', 'stations'] as const,
  leaderboard: ['quiz', 'leaderboard'] as const,
  adminStations: ['quiz', 'admin', 'stations'] as const,
  analytics: ['quiz', 'admin', 'analytics'] as const,
}

// --- Typen (camelCase) ---

export type QuizStation = {
  id: string
  name: string
  description: string | null
  lat: number
  lng: number
  radiusMeters: number
  sortOrder: number
  manualUnlock: boolean
  questionCount: number
  unlocked: boolean
  answeredCount: number
  completed: boolean
  points: number
}

export type QuizAnswerResult = {
  selectedIndex: number
  correct: boolean
  correctIndex: number
  explanation: string | null
  points: number
  timeBonus: number
}

export type QuizQuestion = {
  id: string
  question: string
  options: string[]
  sortOrder: number
  basePoints: number
  answer: QuizAnswerResult | null
}

export type QuizParticipantEntry = {
  rank: number
  uid: string
  name: string
  groupId: string | null
  groupName: string | null
  points: number
  completedStations: number
  correctAnswers: number
  totalAnswers: number
  totalSeconds: number
}

export type QuizGroupEntry = {
  rank: number
  groupId: string
  groupName: string
  points: number
  participants: number
  completedStations: number
  correctAnswers: number
  totalAnswers: number
}

export type QuizLeaderboard = {
  participants: QuizParticipantEntry[]
  groups: QuizGroupEntry[]
  me: QuizParticipantEntry | null
}

export type QuizAdminQuestion = {
  id: string
  stationId: string
  question: string
  options: string[]
  correctIndex: number
  explanation: string | null
  basePoints: number
  sortOrder: number
  active: boolean
}

export type QuizAdminStation = {
  id: string
  name: string
  description: string | null
  lat: number
  lng: number
  radiusMeters: number
  sortOrder: number
  active: boolean
  manualUnlock: boolean
  questions: QuizAdminQuestion[]
}

export type QuizStationStats = {
  id: string
  name: string
  unlocks: number
  completions: number
  correctRate: number
}

export type QuizQuestionStats = {
  id: string
  stationId: string
  stationName: string
  question: string
  answers: number
  correctRate: number
  optionCounts: number[]
}

export type QuizAnalytics = {
  participants: number
  groups: number
  totalAnswers: number
  avgPoints: number
  avgCompletedStations: number
  stations: QuizStationStats[]
  questions: QuizQuestionStats[]
}

export type QuizStationInput = {
  name: string
  description: string | null
  lat: number
  lng: number
  radiusMeters: number
  sortOrder: number
  active: boolean
  manualUnlock: boolean
}

export type QuizQuestionInput = {
  question: string
  options: string[]
  correctIndex: number
  explanation: string | null
  basePoints: number
  sortOrder: number
  active: boolean
}

export type QuizPosition = { lat: number; lng: number; accuracy?: number | null }

// --- Rohformen (snake_case) ---

type RawStation = {
  id: string
  name: string
  description?: string | null
  lat: number
  lng: number
  radius_meters: number
  sort_order: number
  manual_unlock: boolean | number
  question_count: number
  unlocked: boolean | number
  answered_count: number
  completed: boolean | number
  points?: number | null
}

type RawAnswer = {
  selected_index: number
  correct: boolean | number
  correct_index: number
  explanation?: string | null
  points?: number | null
  time_bonus?: number | null
}

type RawQuestion = {
  id: string
  question: string
  options?: string[] | null
  sort_order: number
  base_points: number
  answer: RawAnswer | null
}

type RawParticipant = {
  rank: number
  uid: string
  name: string
  group_id?: string | null
  group_name?: string | null
  points: number
  completed_stations: number
  correct_answers: number
  total_answers: number
  total_seconds: number
}

type RawGroup = {
  rank: number
  group_id: string
  group_name: string
  points: number
  participants: number
  completed_stations: number
  correct_answers: number
  total_answers: number
}

type RawAdminQuestion = {
  id: string
  station_id: string
  question: string
  options?: string[] | null
  correct_index: number
  explanation?: string | null
  base_points: number
  sort_order: number
  active: boolean | number
}

type RawAdminStation = {
  id: string
  name: string
  description?: string | null
  lat: number
  lng: number
  radius_meters: number
  sort_order: number
  active: boolean | number
  manual_unlock: boolean | number
  questions?: RawAdminQuestion[] | null
}

type RawAnalytics = {
  participants: number
  groups: number
  total_answers: number
  avg_points: number
  avg_completed_stations: number
  stations?: { id: string; name: string; unlocks: number; completions: number; correct_rate?: number | null }[] | null
  questions?: {
    id: string
    station_id: string
    station_name: string
    question: string
    answers: number
    correct_rate?: number | null
    option_counts?: number[] | null
  }[] | null
}

// --- Mapping ---

export const mapStation = (r: RawStation): QuizStation => ({
  id: r.id,
  name: r.name,
  description: r.description ?? null,
  lat: r.lat,
  lng: r.lng,
  radiusMeters: r.radius_meters,
  sortOrder: r.sort_order,
  manualUnlock: !!r.manual_unlock,
  questionCount: r.question_count ?? 0,
  unlocked: !!r.unlocked,
  answeredCount: r.answered_count ?? 0,
  completed: !!r.completed,
  points: r.points ?? 0,
})

const mapAnswer = (r: RawAnswer): QuizAnswerResult => ({
  selectedIndex: r.selected_index,
  correct: !!r.correct,
  correctIndex: r.correct_index,
  explanation: r.explanation ?? null,
  points: r.points ?? 0,
  timeBonus: r.time_bonus ?? 0,
})

const mapQuestion = (r: RawQuestion): QuizQuestion => ({
  id: r.id,
  question: r.question,
  options: r.options ?? [],
  sortOrder: r.sort_order,
  basePoints: r.base_points,
  answer: r.answer ? mapAnswer(r.answer) : null,
})

const mapParticipant = (r: RawParticipant): QuizParticipantEntry => ({
  rank: r.rank,
  uid: r.uid,
  name: r.name,
  groupId: r.group_id ?? null,
  groupName: r.group_name ?? null,
  points: r.points,
  completedStations: r.completed_stations,
  correctAnswers: r.correct_answers,
  totalAnswers: r.total_answers,
  totalSeconds: r.total_seconds,
})

const mapGroup = (r: RawGroup): QuizGroupEntry => ({
  rank: r.rank,
  groupId: r.group_id,
  groupName: r.group_name,
  points: r.points,
  participants: r.participants,
  completedStations: r.completed_stations,
  correctAnswers: r.correct_answers,
  totalAnswers: r.total_answers,
})

const mapAdminQuestion = (r: RawAdminQuestion): QuizAdminQuestion => ({
  id: r.id,
  stationId: r.station_id,
  question: r.question,
  options: r.options ?? [],
  correctIndex: r.correct_index,
  explanation: r.explanation ?? null,
  basePoints: r.base_points,
  sortOrder: r.sort_order,
  active: !!r.active,
})

const bySortOrder = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder

const mapAdminStation = (r: RawAdminStation): QuizAdminStation => ({
  id: r.id,
  name: r.name,
  description: r.description ?? null,
  lat: r.lat,
  lng: r.lng,
  radiusMeters: r.radius_meters,
  sortOrder: r.sort_order,
  active: !!r.active,
  manualUnlock: !!r.manual_unlock,
  questions: (r.questions ?? []).map(mapAdminQuestion).sort(bySortOrder),
})

/** Schickt nur gesetzte Felder (PUT ist partiell). */
const stationBody = (input: Partial<QuizStationInput>) => {
  const body: Record<string, unknown> = {}
  if (input.name !== undefined) body.name = input.name
  if (input.description !== undefined) body.description = input.description
  if (input.lat !== undefined) body.lat = input.lat
  if (input.lng !== undefined) body.lng = input.lng
  if (input.radiusMeters !== undefined) body.radius_meters = input.radiusMeters
  if (input.sortOrder !== undefined) body.sort_order = input.sortOrder
  if (input.active !== undefined) body.active = input.active
  if (input.manualUnlock !== undefined) body.manual_unlock = input.manualUnlock
  return body
}

const questionBody = (input: Partial<QuizQuestionInput>) => {
  const body: Record<string, unknown> = {}
  if (input.question !== undefined) body.question = input.question
  if (input.options !== undefined) body.options = input.options
  if (input.correctIndex !== undefined) body.correct_index = input.correctIndex
  if (input.explanation !== undefined) body.explanation = input.explanation
  if (input.basePoints !== undefined) body.base_points = input.basePoints
  if (input.sortOrder !== undefined) body.sort_order = input.sortOrder
  if (input.active !== undefined) body.active = input.active
  return body
}

const enc = encodeURIComponent

// --- Teilnehmende ---

export const fetchQuizStations = async (): Promise<QuizStation[]> => {
  const { data } = await apiClient.get<{ stations: RawStation[] | null }>('/v1/quiz/stations')
  return (data?.stations ?? []).map(mapStation).sort(bySortOrder)
}

export const unlockQuizStation = async (
  stationId: string,
  position: QuizPosition,
): Promise<{ station: QuizStation; questions: QuizQuestion[] }> => {
  const { data } = await apiClient.post<{ station: RawStation; questions: RawQuestion[] | null }>(
    `/v1/quiz/stations/${enc(stationId)}/unlock`,
    {
      lat: position.lat,
      lng: position.lng,
      ...(position.accuracy != null ? { accuracy: position.accuracy } : {}),
    },
  )
  return {
    station: mapStation(data.station),
    questions: (data.questions ?? []).map(mapQuestion).sort(bySortOrder),
  }
}

export const submitQuizAnswer = async (
  questionId: string,
  selectedIndex: number,
): Promise<QuizAnswerResult & { station: QuizStation }> => {
  const { data } = await apiClient.post<Omit<RawAnswer, 'selected_index'> & { station: RawStation }>(
    `/v1/quiz/questions/${enc(questionId)}/answer`,
    { selected_index: selectedIndex },
  )
  return { ...mapAnswer({ ...data, selected_index: selectedIndex }), station: mapStation(data.station) }
}

export const fetchQuizLeaderboard = async (): Promise<QuizLeaderboard> => {
  const { data } = await apiClient.get<{
    participants: RawParticipant[] | null
    groups: RawGroup[] | null
    me: RawParticipant | null
  }>('/v1/quiz/leaderboard')
  return {
    participants: (data?.participants ?? []).map(mapParticipant),
    groups: (data?.groups ?? []).map(mapGroup),
    me: data?.me ? mapParticipant(data.me) : null,
  }
}

// --- Verwaltung ---

export const fetchQuizAdminStations = async (): Promise<QuizAdminStation[]> => {
  const { data } = await apiClient.get<{ stations: RawAdminStation[] | null }>('/v1/quiz/admin/stations')
  return (data?.stations ?? []).map(mapAdminStation).sort(bySortOrder)
}

export const createQuizStation = (input: QuizStationInput) =>
  apiClient.post<RawAdminStation>('/v1/quiz/admin/stations', stationBody(input)).then(r => mapAdminStation(r.data))

export const updateQuizStation = (id: string, input: Partial<QuizStationInput>) =>
  apiClient.put<RawAdminStation>(`/v1/quiz/admin/stations/${enc(id)}`, stationBody(input)).then(r => mapAdminStation(r.data))

export const deleteQuizStation = (id: string) =>
  apiClient.delete(`/v1/quiz/admin/stations/${enc(id)}`).then(() => undefined)

export const createQuizQuestion = (stationId: string, input: QuizQuestionInput) =>
  apiClient
    .post<RawAdminQuestion>(`/v1/quiz/admin/stations/${enc(stationId)}/questions`, questionBody(input))
    .then(r => mapAdminQuestion(r.data))

export const updateQuizQuestion = (id: string, input: Partial<QuizQuestionInput>) =>
  apiClient.put<RawAdminQuestion>(`/v1/quiz/admin/questions/${enc(id)}`, questionBody(input)).then(r => mapAdminQuestion(r.data))

export const deleteQuizQuestion = (id: string) =>
  apiClient.delete(`/v1/quiz/admin/questions/${enc(id)}`).then(() => undefined)

export const resetQuizLeaderboard = () => apiClient.post('/v1/quiz/admin/reset', {}).then(() => undefined)

export const fetchQuizAnalytics = async (): Promise<QuizAnalytics> => {
  const { data } = await apiClient.get<RawAnalytics>('/v1/quiz/admin/analytics')
  return {
    participants: data.participants ?? 0,
    groups: data.groups ?? 0,
    totalAnswers: data.total_answers ?? 0,
    avgPoints: data.avg_points ?? 0,
    avgCompletedStations: data.avg_completed_stations ?? 0,
    stations: (data.stations ?? []).map(s => ({
      id: s.id,
      name: s.name,
      unlocks: s.unlocks,
      completions: s.completions,
      correctRate: s.correct_rate ?? 0,
    })),
    questions: (data.questions ?? []).map(q => ({
      id: q.id,
      stationId: q.station_id,
      stationName: q.station_name,
      question: q.question,
      answers: q.answers,
      correctRate: q.correct_rate ?? 0,
      optionCounts: [0, 1, 2, 3].map(i => q.option_counts?.[i] ?? 0),
    })),
  }
}

/** CSV-Export als Blob (der Server liefert bereits BOM + `;`-Trennung für Excel). */
export const fetchQuizResultsCsv = () =>
  apiClient.get<Blob>('/v1/quiz/admin/export.csv', { responseType: 'blob' }).then(r => r.data)

/** Lesbare Fehlermeldung beim Freischalten; nutzt distance_meters aus der 403-Antwort. */
export const unlockErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    const data = error.data as { distance_meters?: number; radius_meters?: number } | undefined
    if (error.status === 403 && typeof data?.distance_meters === 'number') {
      const radius = typeof data.radius_meters === 'number' ? ` (Radius ${data.radius_meters} m)` : ''
      return `Du bist noch ${Math.round(data.distance_meters)} m entfernt${radius}. Geh näher an die Station heran.`
    }
    if (error.status === 404) return 'Diese Station ist derzeit nicht aktiv.'
    if (error.status === 400) return 'Deine Position ist ungültig. Bitte Standort prüfen.'
    if (error.message) return error.message
  }
  return 'Die Station konnte nicht geladen werden. Prüfe deine Verbindung.'
}

export const answerErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    if (error.status === 409) return 'Diese Frage wurde bereits beantwortet.'
    if (error.status === 403) return 'Die Station ist nicht freigeschaltet.'
    if (error.status === 404) return 'Diese Frage ist nicht mehr aktiv.'
  }
  return 'Antwort konnte nicht gesendet werden. Bitte versuche es erneut.'
}

export const quizErrorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Unbekannter Fehler'
