import { INVITE_CODE_LENGTH } from './inviteCode'

// Elterncodes: genau 6 Ziffern (so lang wie der Einladungscode), angezeigt als "123-456",
// gespeichert/gesendet ohne Bindestrich. Der Elterncode ist vom Einladungscode getrennt
// (inviteCode.ts) und lässt niemanden in die Gruppe eintreten; Eltern sehen damit nur
// Status-Meldungen der Leitung.

export const PARENT_CODE_LENGTH = INVITE_CODE_LENGTH
const GROUP_SIZE = PARENT_CODE_LENGTH / 2

const PARENT_CODE_PATTERN = new RegExp(`^[0-9]{${PARENT_CODE_LENGTH}}$`)

export function isParentCode(value: unknown): value is string {
  return typeof value === 'string' && PARENT_CODE_PATTERN.test(value)
}

/** "123456" -> "123-456". Alles, was kein gültiger Code ist, bleibt unverändert. */
export function formatParentCode(code: string) {
  return isParentCode(code) ? `${code.slice(0, GROUP_SIZE)}-${code.slice(GROUP_SIZE)}` : code
}

export function parentCodeShareText(groupName: string, code: string) {
  return `Elterncode für ${groupName}: ${formatParentCode(code)}. In der App beim ersten Start „Ich bin Elternteil“ antippen und den Code eingeben.`
}

/**
 * QR-Inhalt: die App erkennt an `kind=parent`, dass es ein Elterncode ist (Elterncode und
 * Einladungscode sind gleich lang). Das Schema `rom2028` ist in der App eingetragen.
 */
export function parentCodeQrPayload(code: string) {
  return `rom2028://join?code=${code}&kind=parent`
}
