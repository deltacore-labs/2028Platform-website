import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useShareText } from './useShareText'

const writeText = vi.fn()
const share = vi.fn()

function setNavigator({ withShare }: { withShare: boolean }) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  Object.defineProperty(navigator, 'share', { value: withShare ? share : undefined, configurable: true })
}

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined)
  share.mockReset().mockResolvedValue(undefined)
})
afterEach(() => {
  Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
  vi.useRealTimers()
})

describe('useShareText', () => {
  it('meldet canShare nur, wenn navigator.share existiert', () => {
    setNavigator({ withShare: false })
    expect(renderHook(() => useShareText('x')).result.current.canShare).toBe(false)
    setNavigator({ withShare: true })
    expect(renderHook(() => useShareText('x')).result.current.canShare).toBe(true)
  })

  it('kopiert den Text und meldet „copied“, nach 2,5 s wieder „idle“', async () => {
    vi.useFakeTimers()
    setNavigator({ withShare: false })
    const { result } = renderHook(() => useShareText('Hallo'))
    await act(() => result.current.copy())
    expect(writeText).toHaveBeenCalledWith('Hallo')
    expect(result.current.copyState).toBe('copied')
    act(() => vi.advanceTimersByTime(2500))
    expect(result.current.copyState).toBe('idle')
  })

  it('meldet „failed“, wenn Kopieren nicht geht', async () => {
    setNavigator({ withShare: false })
    writeText.mockRejectedValue(new Error('denied'))
    const { result } = renderHook(() => useShareText('Hallo'))
    await act(() => result.current.copy())
    expect(result.current.copyState).toBe('failed')
  })

  it('teilt über navigator.share mit dem Text', async () => {
    setNavigator({ withShare: true })
    const { result } = renderHook(() => useShareText('Hallo'))
    await act(() => result.current.share())
    expect(share).toHaveBeenCalledWith({ text: 'Hallo' })
    expect(writeText).not.toHaveBeenCalled()
    expect(result.current.copyState).toBe('idle')
  })

  it('behandelt einen abgebrochenen Teilen-Dialog nicht als Fehler', async () => {
    setNavigator({ withShare: true })
    share.mockRejectedValue(Object.assign(new Error('abort'), { name: 'AbortError' }))
    const { result } = renderHook(() => useShareText('Hallo'))
    await act(() => result.current.share())
    expect(writeText).not.toHaveBeenCalled()
    expect(result.current.copyState).toBe('idle')
  })

  it('fällt bei einem anderen Fehler auf Kopieren zurück', async () => {
    setNavigator({ withShare: true })
    share.mockRejectedValue(Object.assign(new Error('nope'), { name: 'NotAllowedError' }))
    const { result } = renderHook(() => useShareText('Hallo'))
    await act(() => result.current.share())
    expect(writeText).toHaveBeenCalledWith('Hallo')
    expect(result.current.copyState).toBe('copied')
  })

  it('kopiert direkt, wenn share ohne navigator.share aufgerufen wird', async () => {
    setNavigator({ withShare: false })
    const { result } = renderHook(() => useShareText('Hallo'))
    await act(() => result.current.share())
    expect(writeText).toHaveBeenCalledWith('Hallo')
  })

  it('tut nichts ohne Text', async () => {
    setNavigator({ withShare: true })
    const { result } = renderHook(() => useShareText(null))
    await act(() => result.current.copy())
    await act(() => result.current.share())
    expect(writeText).not.toHaveBeenCalled()
    expect(share).not.toHaveBeenCalled()
  })
})
