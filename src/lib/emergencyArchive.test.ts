import { describe, expect, it } from 'vitest'
import type { EmergencyReport } from '../types'
import { filterArchive, reportTimestampMs, selectArchived } from './emergencyArchive'

function makeReport(overrides: Partial<EmergencyReport> = {}): EmergencyReport {
  return {
    id: 'r1',
    type: 'emergency',
    subtype: null,
    reporterUid: '',
    reporterName: 'Max Melder',
    reporterPhone: null,
    groupId: null,
    groupName: null,
    groupLeaders: [],
    lat: null,
    lng: null,
    status: 'resolved',
    createdAt: 1_700_000_000,
    assignedTo: 'u1',
    assignedToName: 'Anna Schmidt',
    resolvedNote: 'Erste Hilfe geleistet',
    ...overrides,
  }
}

const NO_FILTER = { query: '', type: 'all', from: '', to: '' } as const

describe('reportTimestampMs', () => {
  it('versteht Sekunden und Millisekunden', () => {
    expect(reportTimestampMs(1_700_000_000)).toBe(1_700_000_000_000)
    expect(reportTimestampMs(1_700_000_000_000)).toBe(1_700_000_000_000)
  })
})

describe('selectArchived', () => {
  it('behält nur abgeschlossene Notfälle, neueste zuerst', () => {
    const result = selectArchived([
      makeReport({ id: 'old', createdAt: 100 }),
      makeReport({ id: 'open', status: 'open', assignedTo: null }),
      makeReport({ id: 'prog', status: 'in_progress' }),
      makeReport({ id: 'new', createdAt: 300 }),
    ])
    expect(result.map(r => r.id)).toEqual(['new', 'old'])
  })

  it('verändert die Eingabe nicht', () => {
    const input = [makeReport({ id: 'a', createdAt: 1 }), makeReport({ id: 'b', createdAt: 2 })]
    selectArchived(input)
    expect(input.map(r => r.id)).toEqual(['a', 'b'])
  })
})

describe('filterArchive', () => {
  const reports = [
    makeReport({ id: 'a', assignedToName: 'Max Mustermann', resolvedNote: 'Kreislauf stabilisiert', reporterName: 'Lena Kurz', createdAt: 1_700_000_000 }),
    makeReport({ id: 'b', type: 'lost', assignedToName: 'Anna Schmidt', resolvedNote: 'Kind gefunden', groupName: 'Gruppe Ärmel', reporterName: 'Tom Weit', createdAt: 1_710_000_000 }),
    makeReport({ id: 'c', type: 'unwell', assignedToName: undefined, resolvedNote: undefined, createdAt: 1_720_000_000 }),
  ]
  const ids = (list: EmergencyReport[]) => list.map(r => r.id)

  it('liefert ohne Filter alles', () => {
    expect(ids(filterArchive(reports, NO_FILTER))).toEqual(['a', 'b', 'c'])
  })

  it('sucht im Übernehmer-Kürzel (ohne Groß-/Kleinschreibung)', () => {
    expect(ids(filterArchive(reports, { ...NO_FILTER, query: 'mmu' }))).toEqual(['a'])
    expect(ids(filterArchive(reports, { ...NO_FILTER, query: 'ASC' }))).toEqual(['b'])
  })

  it('findet den Übernehmer nicht über den vollen Namen', () => {
    expect(filterArchive(reports, { ...NO_FILTER, query: 'Mustermann' })).toEqual([])
  })

  it('sucht in Abschlussnotiz, Melder, Gruppe und Typ', () => {
    expect(ids(filterArchive(reports, { ...NO_FILTER, query: 'kreislauf' }))).toEqual(['a'])
    expect(ids(filterArchive(reports, { ...NO_FILTER, query: 'tom' }))).toEqual(['b'])
    expect(ids(filterArchive(reports, { ...NO_FILTER, query: 'armel' }))).toEqual(['b'])
    expect(ids(filterArchive(reports, { ...NO_FILTER, query: 'vermisst' }))).toEqual(['b'])
  })

  it('verknüpft mehrere Suchbegriffe mit UND', () => {
    expect(ids(filterArchive(reports, { ...NO_FILTER, query: 'kind tom' }))).toEqual(['b'])
    expect(filterArchive(reports, { ...NO_FILTER, query: 'kind lena' })).toEqual([])
  })

  it('filtert nach Typ', () => {
    expect(ids(filterArchive(reports, { ...NO_FILTER, type: 'unwell' }))).toEqual(['c'])
  })

  it('filtert nach Zeitraum (Tage inklusive, Lokalzeit)', () => {
    // 1_710_000_000 = 2024-03-09 16:00 UTC
    expect(ids(filterArchive(reports, { ...NO_FILTER, from: '2024-03-09', to: '2024-03-09' }))).toEqual(['b'])
    expect(ids(filterArchive(reports, { ...NO_FILTER, from: '2024-03-10' }))).toEqual(['c'])
    expect(ids(filterArchive(reports, { ...NO_FILTER, to: '2024-03-08' }))).toEqual(['a'])
  })

  it('kombiniert Filter', () => {
    expect(filterArchive(reports, { query: 'kind', type: 'unwell', from: '', to: '' })).toEqual([])
  })
})
