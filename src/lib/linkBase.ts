// Basis der Eltern- und Beitrittslinks: <Basis>/e/<Elterncode> und <Basis>/g/<Beitrittscode>.
// Die Seiten liegen auf einer Worker-Custom-Domain (App-Repo, worker/src/routes/join-link.ts):
// mit App öffnet iOS/Android den Link direkt in der App (Universal Link / App Link), ohne App
// zeigen sie den Code und die Store-Buttons. Sie prüfen nur das Format und schlagen nichts nach.
// Links sind trotzdem Zugangsdaten wie die Codes: nie loggen, nicht in eigene URLs schreiben,
// nicht an Analytics senden.
export const DEFAULT_LINK_BASE_URL = 'https://rom2028-app.deltacorelabs.de'

export function linkBaseUrl(raw: string | undefined) {
  const trimmed = (raw ?? '').trim()
  return (trimmed || DEFAULT_LINK_BASE_URL).replace(/\/+$/, '')
}

export const LINK_BASE_URL = linkBaseUrl(import.meta.env.VITE_LINK_BASE_URL)
