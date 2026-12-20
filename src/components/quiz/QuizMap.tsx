import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { QuizPosition } from '../../api/quiz'

export type QuizMapMarker = {
  id: string
  name: string
  lat: number
  lng: number
  radiusMeters: number
  color: string
  /** z. B. inaktive Stationen blasser zeichnen */
  dimmed?: boolean
}

type Props = {
  markers: QuizMapMarker[]
  selectedId?: string | null
  onMarkerClick?: (id: string) => void
  /** Wenn gesetzt, setzt ein Klick auf die Karte einen Punkt (z. B. Koordinaten wählen). */
  onMapClick?: (lat: number, lng: number) => void
  /** Vorschau eines gerade bearbeiteten Punkts samt Radius. */
  draft?: { lat: number; lng: number; radiusMeters: number } | null
  /** Eigene (echte oder simulierte) Position. */
  position?: QuizPosition | null
  className?: string
  ariaLabel?: string
}

const ROME_CENTER: L.LatLngExpression = [41.9028, 12.4964]
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'

export function QuizMap({
  markers,
  selectedId = null,
  onMarkerClick,
  onMapClick,
  draft = null,
  position = null,
  className = 'h-[360px]',
  ariaLabel = 'Karte der Quiz-Stationen',
}: Props) {
  const elementRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const stationLayerRef = useRef<L.LayerGroup | null>(null)
  const overlayLayerRef = useRef<L.LayerGroup | null>(null)
  const fittedKeyRef = useRef('')
  const onMarkerClickRef = useRef(onMarkerClick)
  const onMapClickRef = useRef(onMapClick)

  useEffect(() => {
    onMarkerClickRef.current = onMarkerClick
    onMapClickRef.current = onMapClick
  }, [onMarkerClick, onMapClick])

  useEffect(() => {
    if (!elementRef.current || mapRef.current) return
    const map = L.map(elementRef.current, { center: ROME_CENTER, zoom: 13, scrollWheelZoom: false })
    L.tileLayer(TILE_URL, { attribution: '&copy; OpenStreetMap-Mitwirkende', maxZoom: 19 }).addTo(map)
    stationLayerRef.current = L.layerGroup().addTo(map)
    overlayLayerRef.current = L.layerGroup().addTo(map)
    map.on('click', event => onMapClickRef.current?.(event.latlng.lat, event.latlng.lng))
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
      stationLayerRef.current = null
      overlayLayerRef.current = null
      fittedKeyRef.current = ''
    }
  }, [])

  // Stationen zeichnen.
  useEffect(() => {
    const map = mapRef.current
    const layer = stationLayerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    for (const m of markers) {
      const selected = m.id === selectedId
      const opacity = m.dimmed ? 0.45 : 1
      const circle = L.circle([m.lat, m.lng], {
        radius: m.radiusMeters,
        color: m.color,
        weight: selected ? 3 : 1.5,
        opacity,
        fillColor: m.color,
        fillOpacity: selected ? 0.22 : 0.12,
        dashArray: m.dimmed ? '4 4' : undefined,
      })
      const dot = L.circleMarker([m.lat, m.lng], {
        radius: selected ? 9 : 7,
        color: '#ffffff',
        weight: 2,
        fillColor: m.color,
        fillOpacity: opacity,
      }).bindTooltip(m.name, { direction: 'top', offset: [0, -6] })
      for (const shape of [circle, dot]) {
        shape.on('click', event => {
          L.DomEvent.stopPropagation(event)
          onMarkerClickRef.current?.(m.id)
        })
        shape.addTo(layer)
      }
    }
    // Nur neu einpassen, wenn sich die Menge der Stationen ändert.
    const key = markers.map(m => m.id).sort().join('|')
    if (key !== fittedKeyRef.current && markers.length > 0) {
      fittedKeyRef.current = key
      const bounds = L.latLngBounds(markers.map(m => [m.lat, m.lng] as L.LatLngTuple))
      map.fitBounds(bounds.pad(0.2), { maxZoom: 16 })
    }
  }, [markers, selectedId])

  // Ausgewählte Station in den sichtbaren Bereich holen.
  useEffect(() => {
    const map = mapRef.current
    const selected = markers.find(m => m.id === selectedId)
    if (!map || !selected) return
    if (!map.getBounds().contains([selected.lat, selected.lng])) map.panTo([selected.lat, selected.lng])
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur bei Auswahlwechsel
  }, [selectedId])

  // Entwurf und eigene Position.
  useEffect(() => {
    const layer = overlayLayerRef.current
    if (!layer) return
    layer.clearLayers()
    if (draft && Number.isFinite(draft.lat) && Number.isFinite(draft.lng)) {
      L.circle([draft.lat, draft.lng], {
        radius: Number.isFinite(draft.radiusMeters) ? draft.radiusMeters : 0,
        color: '#e76500',
        weight: 2,
        dashArray: '6 4',
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(layer)
      L.circleMarker([draft.lat, draft.lng], {
        radius: 8, color: '#ffffff', weight: 2, fillColor: '#e76500', fillOpacity: 1, interactive: false,
      }).addTo(layer)
    }
    if (position) {
      if (position.accuracy && position.accuracy > 0) {
        L.circle([position.lat, position.lng], {
          radius: position.accuracy, color: '#2563eb', weight: 1, fillOpacity: 0.08, interactive: false,
        }).addTo(layer)
      }
      L.circleMarker([position.lat, position.lng], {
        radius: 7, color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1,
      }).bindTooltip('Deine Position', { direction: 'top', offset: [0, -6] }).addTo(layer)
    }
  }, [draft, position])

  return (
    <div className="relative overflow-hidden rounded-xl border border-hairline-strong">
      <div ref={elementRef} className={`w-full bg-canvas ${className}`} aria-label={ariaLabel} role="region" />
    </div>
  )
}
