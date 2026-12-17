import { describe, expect, it } from 'vitest'
import type { QuizStation } from '../api/quiz'
import { canPlayStation, distanceMeters, formatDistance, formatDuration, getStationStatus, isWithinRadius } from './quizStatus'

const station = (over: Partial<QuizStation> = {}): QuizStation => ({
  id: 's', name: 'S', description: null, lat: 41.9022, lng: 12.4539, radiusMeters: 50, sortOrder: 10,
  manualUnlock: false, questionCount: 2, unlocked: false, answeredCount: 0, completed: false, points: 0, ...over,
})

// ~0.001° Breite ≈ 111 m
const north = (meters: number) => ({ lat: 41.9022 + meters / 111_195, lng: 12.4539 })

describe('quizStatus', () => {
  it('berechnet Distanzen per Haversine', () => {
    expect(distanceMeters(41.9022, 12.4539, 41.9022, 12.4539)).toBe(0)
    expect(distanceMeters(41.9022, 12.4539, north(100).lat, 12.4539)).toBeCloseTo(100, 0)
  })

  it('rechnet die GPS-Genauigkeit gedeckelt auf 50 m an', () => {
    const s = station()
    expect(isWithinRadius(s, { ...north(49), accuracy: null })).toBe(true)
    expect(isWithinRadius(s, { ...north(70), accuracy: 10 })).toBe(false)
    expect(isWithinRadius(s, { ...north(70), accuracy: 25 })).toBe(true)
    expect(isWithinRadius(s, { ...north(120), accuracy: 500 })).toBe(false)
    expect(isWithinRadius(s, { ...north(95), accuracy: 500 })).toBe(true)
    expect(isWithinRadius(s, null)).toBe(false)
  })

  it('leitet den Status ab: abgeschlossen > begonnen > in Reichweite (auch manuell) > gesperrt', () => {
    const far = { ...north(1000), accuracy: 5 }
    expect(getStationStatus(station({ completed: true, unlocked: true }), far)).toBe('completed')
    expect(getStationStatus(station({ unlocked: true }), far)).toBe('open')
    expect(getStationStatus(station({ manualUnlock: true }), null)).toBe('in_range')
    expect(getStationStatus(station(), { ...north(10), accuracy: 5 })).toBe('in_range')
    expect(getStationStatus(station(), far)).toBe('locked')
    expect(canPlayStation('open')).toBe(true)
    expect(canPlayStation('in_range')).toBe(true)
    expect(canPlayStation('locked')).toBe(false)
    expect(canPlayStation('completed')).toBe(false)
  })

  it('formatiert Distanzen und Dauern', () => {
    expect(formatDistance(42.4)).toBe('42 m')
    expect(formatDistance(1530)).toBe('1,5 km')
    expect(formatDistance(null)).toBe('')
    expect(formatDuration(42)).toBe('42 s')
    expect(formatDuration(125)).toBe('2 min')
    expect(formatDuration(3720)).toBe('1 h 02 min')
  })
})
