import { useEffect, useState } from 'react'
import type { QuizPosition } from '../../api/quiz'

export type GeolocationStatus = 'unsupported' | 'waiting' | 'active' | 'denied' | 'error'

const isSupported = () => typeof navigator !== 'undefined' && 'geolocation' in navigator

/** Beobachtet den Browser-Standort, solange `enabled` gesetzt ist. */
export function useGeolocation(enabled: boolean) {
  const [position, setPosition] = useState<QuizPosition | null>(null)
  const [status, setStatus] = useState<Exclude<GeolocationStatus, 'unsupported'>>('waiting')
  const supported = isSupported()

  useEffect(() => {
    if (!enabled || !supported) return
    const id = navigator.geolocation.watchPosition(
      pos => {
        setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy })
        setStatus('active')
      },
      err => setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'error'),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [enabled, supported])

  return { position, status: (supported ? status : 'unsupported') as GeolocationStatus }
}
