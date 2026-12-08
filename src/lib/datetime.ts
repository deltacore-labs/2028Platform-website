const pad = (n: number) => String(n).padStart(2, '0')

/** Unix-Sekunden -> "TT.MM.JJJJ, HH:MM" (de-DE). */
export function formatDate(unix: number) {
  return new Date(unix * 1000).toLocaleString('de-DE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/** Wert eines <input type="datetime-local"> (Lokalzeit) -> Unix-Sekunden. */
export function toUnix(localDatetime: string) {
  return Math.floor(new Date(localDatetime).getTime() / 1000)
}

/** Lokale Zeit, auf die Minute gerundet, im datetime-local-Format; optional um Tage verschoben. */
export function defaultDatetime(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  d.setSeconds(0, 0)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Unix-Sekunden -> datetime-local-Format (Lokalzeit). */
export function toLocalDatetime(unix: number) {
  const date = new Date(unix * 1000)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
