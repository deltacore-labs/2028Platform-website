/** Lesbare Fehlermeldung für die Oberfläche; 403 wird einheitlich übersetzt. */
export function friendlyApiError(error: unknown, fallback: string) {
  if ((error as { response?: { status?: number } } | null)?.response?.status === 403) {
    return 'Dafür fehlt die Berechtigung.'
  }
  const message = error instanceof Error ? error.message : ''
  return message || fallback
}
