import { describe, expect, it } from 'vitest'
import type { EmergencyReport } from '../types'
import { makeUser } from '../test/fixtures'
import {
  MAX_RESOLUTION_NOTE_LENGTH,
  canTakeOver,
  canViewDetails,
  checkCanResolve,
  validateResolutionNote,
} from './emergencyWorkflow'

function makeReport(overrides: Partial<EmergencyReport> = {}): EmergencyReport {
  return {
    id: 'r1',
    type: 'emergency',
    subtype: null,
    reporterUid: '',
    reporterName: 'Melder',
    reporterPhone: null,
    groupId: null,
    groupName: null,
    groupLeaders: [],
    lat: null,
    lng: null,
    status: 'open',
    createdAt: 1_700_000_000,
    assignedTo: null,
    ...overrides,
  }
}

describe('canTakeOver', () => {
  it('erlaubt Übernehmen nur bei offenen Notfällen', () => {
    expect(canTakeOver(makeReport({ status: 'open' }))).toBe(true)
    expect(canTakeOver(makeReport({ status: 'in_progress', assignedTo: 'x' }))).toBe(false)
    expect(canTakeOver(makeReport({ status: 'resolved', assignedTo: 'x' }))).toBe(false)
  })
})

describe('checkCanResolve', () => {
  const malteser = makeUser('malteser', { uid: 'uid-1' })

  it('erlaubt dem Übernehmer das Abschließen', () => {
    const report = makeReport({ status: 'in_progress', assignedTo: 'uid-1', assignedToName: 'Max Mustermann' })
    expect(checkCanResolve(report, malteser)).toEqual({ allowed: true })
  })

  it('verweigert anderen Einsatzkräften mit Hinweis auf das Übernehmer-Kürzel (nie dem vollen Namen)', () => {
    const report = makeReport({ status: 'in_progress', assignedTo: 'uid-2', assignedToName: 'Max Mustermann' })
    const result = checkCanResolve(report, makeUser('miniteam', { uid: 'uid-1' }))
    expect(result.allowed).toBe(false)
    expect(result.reason).toBe('Nur der Übernehmer (MMU) kann diesen Notfall abschließen.')
    expect(result.reason).not.toContain('Mustermann')
  })

  it('verweigert ohne bekannten Übernehmer mit allgemeinem Hinweis', () => {
    const report = makeReport({ status: 'in_progress', assignedTo: null })
    const result = checkCanResolve(report, malteser)
    expect(result.allowed).toBe(false)
    expect(result.reason).toBe('Nur der Übernehmer kann diesen Notfall abschließen.')
  })

  it('verlangt bei offenen Notfällen zuerst das Übernehmen', () => {
    const result = checkCanResolve(makeReport({ status: 'open' }), malteser)
    expect(result.allowed).toBe(false)
    expect(result.reason).toBe('Der Notfall muss zuerst übernommen werden.')
  })

  it('erlaubt dem Admin das Abschließen fremder, laufender Notfälle – offene müssen auch für ihn erst übernommen werden', () => {
    const admin = makeUser('admin', { uid: 'uid-admin' })
    expect(checkCanResolve(makeReport({ status: 'open' }), admin).allowed).toBe(false)
    expect(checkCanResolve(makeReport({ status: 'in_progress', assignedTo: 'uid-2' }), admin).allowed).toBe(true)
  })

  it('verweigert allen bei bereits abgeschlossenen Notfällen', () => {
    const report = makeReport({ status: 'resolved', assignedTo: 'uid-1' })
    expect(checkCanResolve(report, malteser).allowed).toBe(false)
    expect(checkCanResolve(report, makeUser('admin')).allowed).toBe(false)
  })

  it('verweigert ohne angemeldeten Nutzer', () => {
    expect(checkCanResolve(makeReport({ status: 'in_progress', assignedTo: 'uid-1' }), null).allowed).toBe(false)
  })
})

describe('canViewDetails', () => {
  const malteser = makeUser('malteser', { uid: 'uid-1' })

  it('zeigt bei offenen Notfällen für niemanden Details, auch nicht für Admins', () => {
    expect(canViewDetails(makeReport({ status: 'open' }), malteser)).toBe(false)
    expect(canViewDetails(makeReport({ status: 'open' }), makeUser('admin'))).toBe(false)
  })

  it('zeigt dem Übernehmer und Admins die Details, anderen nicht', () => {
    const report = makeReport({ status: 'in_progress', assignedTo: 'uid-1' })
    expect(canViewDetails(report, malteser)).toBe(true)
    expect(canViewDetails(report, makeUser('admin', { uid: 'uid-admin' }))).toBe(true)
    expect(canViewDetails(report, makeUser('miniteam', { uid: 'uid-2' }))).toBe(false)
    expect(canViewDetails(report, null)).toBe(false)
  })

  it('lässt erledigte Notfälle sichtbar', () => {
    expect(canViewDetails(makeReport({ status: 'resolved', assignedTo: 'uid-2' }), malteser)).toBe(true)
  })
})

describe('validateResolutionNote', () => {
  it('verlangt eine Notiz', () => {
    expect(validateResolutionNote('')).toEqual({ valid: false, error: 'Bitte eintragen, was gemacht wurde.' })
    expect(validateResolutionNote('   \n ')).toEqual({ valid: false, error: 'Bitte eintragen, was gemacht wurde.' })
  })

  it('liefert die getrimmte Notiz', () => {
    expect(validateResolutionNote('  Erste Hilfe geleistet \n')).toEqual({ valid: true, note: 'Erste Hilfe geleistet' })
  })

  it('begrenzt die Länge', () => {
    expect(validateResolutionNote('x'.repeat(MAX_RESOLUTION_NOTE_LENGTH)).valid).toBe(true)
    const tooLong = validateResolutionNote('x'.repeat(MAX_RESOLUTION_NOTE_LENGTH + 1))
    expect(tooLong.valid).toBe(false)
  })
})
