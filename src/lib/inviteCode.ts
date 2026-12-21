// Beitrittscodes: genau 6 Ziffern, angezeigt als "123 456", gespeichert/gesendet/im QR-Code
// ohne Leerzeichen. Gleiches Format wie worker/src/invite-code.ts.
// Die Webseite erzeugt Codes nie selbst (die Muster-Regel "höchstens drei gleiche oder
// aufeinanderfolgende Ziffern" gilt nur beim Erzeugen im Worker) und prüft hier deshalb
// kein Muster.

export const INVITE_CODE_LENGTH = 6
const GROUP_SIZE = INVITE_CODE_LENGTH / 2

const INVITE_CODE_PATTERN = new RegExp(`^[0-9]{${INVITE_CODE_LENGTH}}$`)

export function isInviteCode(value: unknown): value is string {
  return typeof value === 'string' && INVITE_CODE_PATTERN.test(value)
}

/** Entfernt Leerzeichen und Bindestriche; liefert den 8-stelligen Code oder null. */
export function normalizeInviteCode(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const cleaned = input.replace(/[\s-]/g, '')
  return isInviteCode(cleaned) ? cleaned : null
}

/** "12345678" -> "1234 5678". Alles, was kein gültiger Code ist, bleibt unverändert. */
export function formatInviteCode(code: string) {
  return isInviteCode(code) ? `${code.slice(0, GROUP_SIZE)} ${code.slice(GROUP_SIZE)}` : code
}

/** Text zum Weitergeben an Teilnehmende. Einen Beitrittslink gibt es (noch) nicht, nur den Code. */
export function inviteCodeShareText(groupName: string, code: string) {
  return [
    `Beitrittscode für ${groupName}: ${formatInviteCode(code)}`,
    'In der App beim ersten Start den Code im Feld für den Gruppen-Code eingeben oder den QR-Code scannen.',
  ].join('\n\n')
}
