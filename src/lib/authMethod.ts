import type { AppUser, AuthMethod } from '../types'

const LABELS: Record<AuthMethod, string> = {
  group_code: 'Gruppencode (anonym)',
  account: 'Konto (E-Mail/Passwort)',
  passkey: 'Passkey',
  google: 'Google',
  apple: 'Apple',
  none: 'Kein Login',
}

/** Feste Reihenfolge für Filter-Dropdown. */
const ORDER: AuthMethod[] = ['group_code', 'account', 'passkey', 'google', 'apple', 'none']

function isAuthMethod(value: unknown): value is AuthMethod {
  return typeof value === 'string' && (ORDER as string[]).includes(value)
}

/**
 * Anmeldemethode eines Nutzers. Bevorzugt `authMethod` vom Backend (falls geliefert),
 * sonst Ableitung aus `isAnonymous`/`hasAccount` (GET /v1/users liefert weder Provider
 * noch Passkey-Info).
 */
export function getAuthMethod(user: Pick<AppUser, 'isAnonymous' | 'hasAccount' | 'authMethod'>): AuthMethod {
  if (isAuthMethod(user.authMethod)) return user.authMethod
  if (user.isAnonymous) return 'group_code'
  return user.hasAccount ? 'account' : 'none'
}

export function authMethodLabel(method: AuthMethod): string {
  return LABELS[method]
}

/** Filter-Prädikat; leerer Filter lässt alle durch. */
export function matchesAuthMethod(user: AppUser, filter: AuthMethod | ''): boolean {
  return !filter || getAuthMethod(user) === filter
}

/** Methoden, die in der Nutzerliste tatsächlich vorkommen (feste Reihenfolge). */
export function availableAuthMethods(users: AppUser[]): AuthMethod[] {
  const present = new Set(users.map(getAuthMethod))
  return ORDER.filter(m => present.has(m))
}
