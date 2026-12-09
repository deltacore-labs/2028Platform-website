import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultDatetime, formatDate, toLocalDatetime, toUnix } from './datetime'

describe('datetime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2028-06-15T10:30:45'))
  })
  afterEach(() => vi.useRealTimers())

  it('defaultDatetime rundet auf die Minute und nutzt Lokalzeit', () => {
    expect(defaultDatetime()).toBe('2028-06-15T10:30')
  })

  it('defaultDatetime verschiebt um Tage, auch über Monatsgrenzen', () => {
    expect(defaultDatetime(1)).toBe('2028-06-16T10:30')
    expect(defaultDatetime(16)).toBe('2028-07-01T10:30')
  })

  it('toUnix und toLocalDatetime sind zueinander invers', () => {
    const unix = toUnix('2028-06-15T10:30')
    expect(Number.isInteger(unix)).toBe(true)
    expect(toLocalDatetime(unix)).toBe('2028-06-15T10:30')
  })

  it('toUnix liefert Sekunden, nicht Millisekunden', () => {
    expect(toUnix('2028-06-15T10:30')).toBe(Math.floor(new Date('2028-06-15T10:30').getTime() / 1000))
  })

  it('formatDate formatiert deutsch (TT.MM.JJJJ, HH:MM)', () => {
    const unix = toUnix('2028-06-15T09:05')
    expect(formatDate(unix)).toMatch(/^15\.06\.2028,? 09:05$/)
  })

  it('toLocalDatetime füllt einstellige Werte mit 0 auf', () => {
    expect(toLocalDatetime(toUnix('2028-01-02T03:04'))).toBe('2028-01-02T03:04')
  })
})
