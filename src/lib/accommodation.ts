// Spiegelt parseAccommodation aus worker/src/accommodation.ts (Grenzen und Regeln müssen übereinstimmen).
export const ACCOMMODATION_LIMITS = { name: 120, address: 300, phone: 40 } as const

export type Accommodation = {
  name: string | null
  address: string | null
  phone: string | null
  lat: number | null
  lng: number | null
}

export type AccommodationForm = { name: string; address: string; phone: string; lat: string; lng: string }
export type AccommodationErrors = Partial<Record<keyof AccommodationForm, string>>

const PHONE_PATTERN = /^[+0-9 ()/-]+$/
const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/

export function formFromAccommodation(a: Accommodation): AccommodationForm {
  return {
    name: a.name ?? '',
    address: a.address ?? '',
    phone: a.phone ?? '',
    lat: a.lat === null ? '' : String(a.lat),
    lng: a.lng === null ? '' : String(a.lng),
  }
}

function coordinate(raw: string, limit: number): { value: number | null } | { error: string } {
  const text = raw.trim().replace(',', '.')
  if (text === '') return { value: null }
  if (!NUMBER_PATTERN.test(text)) return { error: 'Bitte eine Zahl eingeben' }
  const value = Number(text)
  if (Math.abs(value) > limit) return { error: `Zwischen -${limit} und ${limit}` }
  return { value }
}

export function validateAccommodation(
  form: AccommodationForm,
): { ok: true; value: Accommodation } | { ok: false; errors: AccommodationErrors } {
  const errors: AccommodationErrors = {}
  const text = (key: 'name' | 'address' | 'phone') => {
    const trimmed = form[key].trim()
    if (trimmed.length > ACCOMMODATION_LIMITS[key]) {
      errors[key] = `Höchstens ${ACCOMMODATION_LIMITS[key]} Zeichen`
      return null
    }
    return trimmed === '' ? null : trimmed
  }
  const name = text('name')
  const address = text('address')
  const phone = text('phone')
  if (phone && !errors.phone && !PHONE_PATTERN.test(phone)) errors.phone = 'Nur Ziffern und + ( ) / - erlaubt'

  const lat = coordinate(form.lat, 90)
  const lng = coordinate(form.lng, 180)
  if ('error' in lat) errors.lat = lat.error
  if ('error' in lng) errors.lng = lng.error
  if ('value' in lat && 'value' in lng && (lat.value === null) !== (lng.value === null)) {
    const message = 'Breiten- und Längengrad nur gemeinsam angeben'
    if (lat.value === null) errors.lat = message
    else errors.lng = message
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: {
      name,
      address,
      phone,
      lat: 'value' in lat ? lat.value : null,
      lng: 'value' in lng ? lng.value : null,
    },
  }
}
