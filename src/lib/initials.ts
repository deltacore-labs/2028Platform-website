/**
 * Leitet aus einem Anzeigenamen ein deterministisches 3-Buchstaben-Kürzel ab
 * (z. B. "Max Mustermann" -> "MMU"), damit im Web nicht der volle Name des
 * Übernehmers eines Notfalls angezeigt werden muss.
 *
 * Regel: erster Buchstabe des ersten Namensteils + die ersten zwei Buchstaben des
 * letzten Namensteils. Bei nur einem Namensteil die ersten drei Buchstaben. Fehlen
 * Buchstaben, wird mit weiteren Buchstaben des Vornamens und zuletzt mit "X"
 * aufgefüllt. Umlaute/Akzente werden entfernt, "ß" wird zu "SS".
 * Liefert null, wenn der Name keinen Buchstaben enthält.
 */
export const INITIALS_LENGTH = 3

function lettersOf(part: string): string[] {
  return Array.from(
    part
      .toUpperCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^\p{L}]/gu, ''),
  )
}

export function toInitials(name: string | null | undefined): string | null {
  if (typeof name !== 'string') return null
  const parts = name.trim().split(/\s+/).map(lettersOf).filter(letters => letters.length > 0)
  if (parts.length === 0) return null

  const first = parts[0]
  const last = parts.length > 1 ? parts[parts.length - 1] : null
  const rest = last ? [...last, ...first.slice(1)] : first.slice(1)

  return [first[0], ...rest].concat(Array(INITIALS_LENGTH).fill('X')).slice(0, INITIALS_LENGTH).join('')
}
