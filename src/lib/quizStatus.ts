import type { QuizPosition, QuizStation } from '../api/quiz'

export type QuizStationStatus = 'completed' | 'open' | 'in_range' | 'locked'

/** Obergrenze, wie viel GPS-Ungenauigkeit dem Radius gutgeschrieben wird (wie im Server). */
export const MAX_ACCURACY_TOLERANCE_M = 50

const EARTH_RADIUS_M = 6_371_000
const toRad = (deg: number) => (deg * Math.PI) / 180

/** Haversine-Distanz in Metern. */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function distanceToStation(station: Pick<QuizStation, 'lat' | 'lng'>, position: QuizPosition | null): number | null {
  if (!position) return null
  return distanceMeters(position.lat, position.lng, station.lat, station.lng)
}

/** Wie die Server-Prüfung: Radius plus (gedeckelte) GPS-Genauigkeit. */
export function isWithinRadius(station: QuizStation, position: QuizPosition | null): boolean {
  const distance = distanceToStation(station, position)
  if (distance === null) return false
  const tolerance = Math.min(Math.max(position?.accuracy ?? 0, 0), MAX_ACCURACY_TOLERANCE_M)
  return distance <= station.radiusMeters + tolerance
}

/**
 * - completed: alle Fragen beantwortet
 * - open: bereits freigeschaltet (bleibt auch außerhalb des Radius spielbar)
 * - in_range: im Geofence oder manuell freigegeben → kann gestartet werden
 * - locked: sonst
 */
export function getStationStatus(station: QuizStation, position: QuizPosition | null): QuizStationStatus {
  if (station.completed) return 'completed'
  if (station.unlocked) return 'open'
  if (station.manualUnlock || isWithinRadius(station, position)) return 'in_range'
  return 'locked'
}

export const canPlayStation = (status: QuizStationStatus) => status === 'open' || status === 'in_range'

export const STATUS_LABELS: Record<QuizStationStatus, string> = {
  locked: 'Gesperrt',
  in_range: 'In Reichweite',
  open: 'Begonnen',
  completed: 'Abgeschlossen',
}

export const STATUS_COLORS: Record<QuizStationStatus, string> = {
  locked: '#8396a8',
  in_range: '#0057d2',
  open: '#e76500',
  completed: '#188918',
}

export function formatDistance(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return ''
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} km`
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`
  if (m > 0) return `${m} min`
  return `${s} s`
}
