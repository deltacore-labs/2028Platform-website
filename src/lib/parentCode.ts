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

// Elternlink: <Basis>/e/<Code>. Die Seite liegt auf einer Worker-Custom-Domain (App-Repo,
// worker/src/routes/join-link.ts): mit App öffnet iOS/Android den Link direkt in der App
// (Universal Link / App Link), ohne App zeigt sie den Code und die Store-Buttons. Sie prüft nur
// das Format und schlägt nichts nach. Der Link ist trotzdem ein Zugangsdatum wie der Code:
// nie loggen, nicht in eigene URLs schreiben, nicht an Analytics senden.
export const DEFAULT_LINK_BASE_URL = 'https://rom2028-app.deltacorelabs.de'

export function linkBaseUrl(raw: string | undefined) {
  const trimmed = (raw ?? '').trim()
  return (trimmed || DEFAULT_LINK_BASE_URL).replace(/\/+$/, '')
}

export const LINK_BASE_URL = linkBaseUrl(import.meta.env.VITE_LINK_BASE_URL)

/** Elternlink für einen gültigen 6-stelligen Code, sonst null. */
export function parentLink(code: string, base: string = LINK_BASE_URL): string | null {
  return isParentCode(code) ? `${base}/e/${code}` : null
}

export function parentCodeShareText(groupName: string, code: string, base: string = LINK_BASE_URL) {
  const formatted = formatParentCode(code)
  const link = parentLink(code, base)
  return [
    `Elterncode für ${groupName}: ${formatted}`,
    ...(link ? [`Link zum Öffnen in der App (ohne App geht es zum Store):\n${link}`] : []),
    `Oder in der App den Code ${formatted} im Feld für den Gruppen-Code eingeben.`,
  ].join('\n\n')
}

/**
 * QR-Inhalt: die App erkennt an `kind=parent`, dass es ein Elterncode ist (Elterncode und
 * Einladungscode sind gleich lang). Das Schema `rom2028` ist in der App eingetragen.
 *
 * Bewusst (noch) nicht der https-Elternlink: Der Scanner der App (src/utils/inviteCode.ts,
 * extractInviteCode) nimmt ohne `code=` alle Ziffern der Eingabe, aus „…/e/123456“ würde
 * „202812“, und ohne `kind=parent` gilt der Scan als Beitrittscode. Umstellen erst, wenn die App
 * `/e/<code>` beim Scannen als Elterncode erkennt; dann öffnet auch die Handykamera ohne App den Store.
 */
export function parentCodeQrPayload(code: string) {
  return `rom2028://join?code=${code}&kind=parent`
}
