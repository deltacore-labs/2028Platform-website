import { describe, expect, it } from 'vitest'
import {
  formatRate,
  nextSortOrder,
  parseQuestionForm,
  parseStationForm,
  questionToForm,
  sortQuestionsByDifficulty,
  stationToForm,
} from './quizAdminForm'

describe('quizAdminForm', () => {
  it('prüft und wandelt das Stationsformular (Komma als Dezimaltrenner, Radius 10–1000)', () => {
    const form = { ...stationToForm(undefined, 30), name: ' Petersdom ', lat: '41,9022', lng: '12.4539', description: '  ' }
    expect(parseStationForm(form)).toEqual({
      ok: true,
      value: { name: 'Petersdom', description: null, lat: 41.9022, lng: 12.4539, radiusMeters: 75, sortOrder: 30, active: true, manualUnlock: false },
    })
    expect(parseStationForm({ ...form, name: '' })).toMatchObject({ ok: false })
    expect(parseStationForm({ ...form, lat: '' })).toMatchObject({ ok: false, error: expect.stringMatching(/Breitengrad/) })
    expect(parseStationForm({ ...form, lng: '200' })).toMatchObject({ ok: false, error: expect.stringMatching(/Längengrad/) })
    expect(parseStationForm({ ...form, radius: '5' })).toMatchObject({ ok: false, error: expect.stringMatching(/Radius/) })
    expect(parseStationForm({ ...form, radius: '1001' })).toMatchObject({ ok: false })
    expect(parseStationForm({ ...form, sortOrder: '1.5' })).toMatchObject({ ok: false })
  })

  it('prüft das Fragenformular (4 verschiedene Antworten, Punkte 0–1000)', () => {
    const form = { ...questionToForm(), question: 'Wie?', options: ['a', 'b', 'c', 'd'] as [string, string, string, string], correctIndex: 3 }
    expect(parseQuestionForm(form)).toEqual({
      ok: true,
      value: { question: 'Wie?', options: ['a', 'b', 'c', 'd'], correctIndex: 3, explanation: null, basePoints: 100, sortOrder: 10, active: true },
    })
    expect(parseQuestionForm({ ...form, options: ['a', 'b', 'c', ' '] })).toMatchObject({ ok: false })
    expect(parseQuestionForm({ ...form, options: ['a', 'A', 'c', 'd'] })).toMatchObject({ ok: false, error: expect.stringMatching(/unterscheiden/) })
    expect(parseQuestionForm({ ...form, basePoints: '1001' })).toMatchObject({ ok: false })
    expect(parseQuestionForm({ ...form, basePoints: '-1' })).toMatchObject({ ok: false })
    expect(parseQuestionForm({ ...form, question: '' })).toMatchObject({ ok: false })
  })

  it('übernimmt bestehende Werte ins Formular', () => {
    expect(questionToForm({
      id: 'q', stationId: 's', question: 'F', options: ['a', 'b'], correctIndex: 1, explanation: null, basePoints: 50, sortOrder: 20, active: false,
    })).toEqual({ question: 'F', options: ['a', 'b', '', ''], correctIndex: 1, explanation: '', basePoints: '50', sortOrder: '20', active: false })
  })

  it('berechnet die nächste Reihenfolge, Quoten und sortiert Fragen nach Schwierigkeit', () => {
    expect(nextSortOrder([])).toBe(10)
    expect(nextSortOrder([{ sortOrder: 10 }, { sortOrder: 40 }])).toBe(50)
    expect(formatRate(0.666)).toBe('67 %')
    expect(formatRate(0, 0)).toBe('–')
    const sorted = sortQuestionsByDifficulty([
      { id: 'none', answers: 0, correctRate: 0 },
      { id: 'easy', answers: 4, correctRate: 0.9 },
      { id: 'hard', answers: 4, correctRate: 0.25 },
    ])
    expect(sorted.map(q => q.id)).toEqual(['hard', 'easy', 'none'])
  })
})
