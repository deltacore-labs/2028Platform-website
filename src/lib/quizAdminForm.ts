import type { QuizAdminQuestion, QuizAdminStation, QuizQuestionInput, QuizStationInput } from '../api/quiz'

export type StationFormState = {
  name: string
  description: string
  lat: string
  lng: string
  radius: string
  sortOrder: string
  active: boolean
  manualUnlock: boolean
}

export type QuestionFormState = {
  question: string
  options: [string, string, string, string]
  correctIndex: number
  explanation: string
  basePoints: string
  sortOrder: string
  active: boolean
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

/** Akzeptiert „41.9022" und „41,9022". */
function parseNumber(raw: string): number {
  const normalized = raw.trim().replace(',', '.')
  if (!normalized) return NaN
  return Number(normalized)
}

/** Nächste freie Reihenfolge in 10er-Schritten. */
export const nextSortOrder = (items: { sortOrder: number }[]) =>
  items.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 10

export const formatCoordinate = (value: number) => String(Math.round(value * 1e6) / 1e6)

export function stationToForm(station?: QuizAdminStation, sortOrder = 10): StationFormState {
  return {
    name: station?.name ?? '',
    description: station?.description ?? '',
    lat: station ? String(station.lat) : '',
    lng: station ? String(station.lng) : '',
    radius: String(station?.radiusMeters ?? 75),
    sortOrder: String(station?.sortOrder ?? sortOrder),
    active: station?.active ?? true,
    manualUnlock: station?.manualUnlock ?? false,
  }
}

export function questionToForm(question?: QuizAdminQuestion, sortOrder = 10): QuestionFormState {
  const o = question?.options ?? []
  return {
    question: question?.question ?? '',
    options: [o[0] ?? '', o[1] ?? '', o[2] ?? '', o[3] ?? ''],
    correctIndex: question?.correctIndex ?? 0,
    explanation: question?.explanation ?? '',
    basePoints: String(question?.basePoints ?? 100),
    sortOrder: String(question?.sortOrder ?? sortOrder),
    active: question?.active ?? true,
  }
}

export function parseStationForm(form: StationFormState): Result<QuizStationInput> {
  const name = form.name.trim()
  if (!name) return { ok: false, error: 'Bitte einen Namen eingeben.' }
  if (name.length > 200) return { ok: false, error: 'Der Name ist zu lang (max. 200 Zeichen).' }
  if (form.description.trim().length > 2000) return { ok: false, error: 'Die Beschreibung ist zu lang (max. 2000 Zeichen).' }
  const lat = parseNumber(form.lat)
  const lng = parseNumber(form.lng)
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return { ok: false, error: 'Ungültiger Breitengrad (−90 bis 90).' }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return { ok: false, error: 'Ungültiger Längengrad (−180 bis 180).' }
  const radius = parseNumber(form.radius)
  if (!Number.isFinite(radius) || radius < 10 || radius > 1000) {
    return { ok: false, error: 'Der Radius muss zwischen 10 und 1000 m liegen.' }
  }
  const sortOrder = parseNumber(form.sortOrder)
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 1_000_000) return { ok: false, error: 'Ungültige Reihenfolge.' }
  return {
    ok: true,
    value: {
      name,
      description: form.description.trim() || null,
      lat,
      lng,
      radiusMeters: Math.round(radius),
      sortOrder,
      active: form.active,
      manualUnlock: form.manualUnlock,
    },
  }
}

export function parseQuestionForm(form: QuestionFormState): Result<QuizQuestionInput> {
  const question = form.question.trim()
  if (!question) return { ok: false, error: 'Bitte eine Frage eingeben.' }
  if (question.length > 1000) return { ok: false, error: 'Die Frage ist zu lang (max. 1000 Zeichen).' }
  const options = form.options.map(o => o.trim())
  if (options.some(o => !o)) return { ok: false, error: 'Alle vier Antwortmöglichkeiten ausfüllen.' }
  if (options.some(o => o.length > 200)) return { ok: false, error: 'Antworten dürfen max. 200 Zeichen lang sein.' }
  if (new Set(options.map(o => o.toLocaleLowerCase('de'))).size !== options.length) {
    return { ok: false, error: 'Die Antwortmöglichkeiten müssen sich unterscheiden.' }
  }
  if (!Number.isInteger(form.correctIndex) || form.correctIndex < 0 || form.correctIndex > 3) {
    return { ok: false, error: 'Bitte die richtige Antwort markieren.' }
  }
  if (form.explanation.trim().length > 2000) return { ok: false, error: 'Die Erklärung ist zu lang (max. 2000 Zeichen).' }
  const basePoints = parseNumber(form.basePoints)
  if (!Number.isInteger(basePoints) || basePoints < 0 || basePoints > 1000) {
    return { ok: false, error: 'Punkte müssen zwischen 0 und 1000 liegen.' }
  }
  const sortOrder = parseNumber(form.sortOrder)
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 1_000_000) return { ok: false, error: 'Ungültige Reihenfolge.' }
  return {
    ok: true,
    value: {
      question,
      options,
      correctIndex: form.correctIndex,
      explanation: form.explanation.trim() || null,
      basePoints,
      sortOrder,
      active: form.active,
    },
  }
}

/** 0.67 → „67 %"; ohne Antworten → „–". */
export function formatRate(rate: number, answers?: number): string {
  if (answers === 0 || !Number.isFinite(rate)) return '–'
  return `${Math.round(rate * 100)} %`
}

export const formatNumber = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })

/** Schwierigste zuerst (niedrigste Richtig-Quote), Fragen ohne Antworten ans Ende. */
export function sortQuestionsByDifficulty<T extends { answers: number; correctRate: number }>(questions: T[]): T[] {
  return [...questions].sort(
    (a, b) => Number(a.answers === 0) - Number(b.answers === 0) || a.correctRate - b.correctRate,
  )
}
