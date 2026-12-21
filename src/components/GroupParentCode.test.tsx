import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'

const fetchCode = vi.fn()
const rotateCode = vi.fn()
const createIfMissing = vi.fn()
const toDataUrl = vi.fn()
vi.mock('qrcode', () => ({ default: { toDataURL: (...a: unknown[]) => toDataUrl(...a) } }))
vi.mock('../api/groups', () => ({
  fetchGroupParentCode: (...a: unknown[]) => fetchCode(...a),
  rotateGroupParentCode: (...a: unknown[]) => rotateCode(...a),
  createGroupParentCodeIfMissing: (...a: unknown[]) => createIfMissing(...a),
}))

import { GroupParentCode } from './GroupParentCode'
import { parentCodeShareText } from '../lib/parentCode'

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const utils = render(
    <QueryClientProvider client={client}>
      <GroupParentCode groupId="g1" groupName="Gruppe Nord" />
    </QueryClientProvider>,
  )
  return { ...utils, user: userEvent.setup() }
}

beforeEach(() => {
  fetchCode.mockReset()
  rotateCode.mockReset()
  createIfMissing.mockReset()
  toDataUrl.mockReset()
  toDataUrl.mockResolvedValue('data:image/png;base64,AAA')
})

describe('GroupParentCode', () => {
  it('zeigt vorhandenen Code als 123-456 mit QR-Code und ohne Neuerzeugung', async () => {
    fetchCode.mockResolvedValue('123456')
    renderCard()
    expect(await screen.findByText('123-456')).toBeInTheDocument()
    expect(screen.getByText('Elterncode')).toBeInTheDocument()
    expect(screen.getByLabelText('Elterncode 1 2 3 4 5 6')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'QR-Code für Eltern der Gruppe Gruppe Nord' })).toHaveAttribute(
      'src',
      'data:image/png;base64,AAA',
    )
    expect(createIfMissing).not.toHaveBeenCalled()
  })

  it('kodiert den QR-Code als Eltern-Link mit kind=parent', async () => {
    fetchCode.mockResolvedValue('123456')
    renderCard()
    await screen.findByRole('img', { name: /QR-Code für Eltern/ })
    expect(toDataUrl).toHaveBeenCalledWith(
      'rom2028://join?code=123456&kind=parent',
      expect.objectContaining({ errorCorrectionLevel: 'M', margin: 4 }),
    )
  })

  it('zeigt den Code weiter, wenn der QR-Code nicht erzeugt werden kann', async () => {
    fetchCode.mockResolvedValue('123456')
    toDataUrl.mockRejectedValue(new Error('kaputt'))
    renderCard()
    expect(await screen.findByText('123-456')).toBeInTheDocument()
    await waitFor(() => expect(toDataUrl).toHaveBeenCalled())
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('erzeugt bei null genau einmal automatisch einen Code (ifMissing)', async () => {
    fetchCode.mockResolvedValue(null)
    createIfMissing.mockResolvedValue('112233')
    renderCard()
    expect(await screen.findByText('112-233')).toBeInTheDocument()
    expect(createIfMissing).toHaveBeenCalledTimes(1)
    expect(createIfMissing).toHaveBeenCalledWith('g1')
    expect(rotateCode).not.toHaveBeenCalled()
  })

  it('bei Fehler der Auto-Erzeugung: Fehlerzustand, keine Schleife, „Erneut versuchen“ versucht es erneut', async () => {
    fetchCode.mockResolvedValue(null)
    createIfMissing.mockRejectedValueOnce(new ApiError('Server kaputt', 500)).mockResolvedValueOnce('112233')
    const { user } = renderCard()
    expect(await screen.findByRole('alert')).toHaveTextContent('Server kaputt')
    expect(createIfMissing).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByText('112-233')).toBeInTheDocument()
    expect(createIfMissing).toHaveBeenCalledTimes(2)
  })

  it('bei Ladefehler: „Erneut versuchen“ lädt neu', async () => {
    fetchCode.mockRejectedValueOnce(new ApiError('Offline', 500)).mockResolvedValueOnce('123456')
    const { user } = renderCard()
    expect(await screen.findByRole('alert')).toHaveTextContent('Offline')
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByText('123-456')).toBeInTheDocument()
    expect(createIfMissing).not.toHaveBeenCalled()
  })

  it('erneuert erst nach Bestätigung', async () => {
    fetchCode.mockResolvedValue('123456')
    rotateCode.mockResolvedValue('654321')
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Code erneuern' }))
    expect(rotateCode).not.toHaveBeenCalled()
    const dialog = screen.getByRole('alertdialog', { name: 'Neuen Elterncode erzeugen?' })
    expect(dialog).toHaveTextContent('Neuen Elterncode erzeugen?')
    expect(dialog).toHaveTextContent('Der bisherige Code funktioniert danach nicht mehr. Eltern, die schon verknüpft sind, bleiben es.')
    await user.click(screen.getByRole('button', { name: 'Neuen Code erzeugen' }))
    expect(await screen.findByText('654-321')).toBeInTheDocument()
    await waitFor(() =>
      expect(toDataUrl).toHaveBeenLastCalledWith('rom2028://join?code=654321&kind=parent', expect.anything()),
    )
    expect(rotateCode).toHaveBeenCalledTimes(1)
    expect(rotateCode).toHaveBeenCalledWith('g1')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('Abbrechen erneuert nicht', async () => {
    fetchCode.mockResolvedValue('123456')
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Code erneuern' }))
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(rotateCode).not.toHaveBeenCalled()
    expect(screen.getByText('123-456')).toBeInTheDocument()
  })

  it('kopiert Link und Code zusammen', async () => {
    fetchCode.mockResolvedValue('123456')
    const writeText = vi.fn().mockResolvedValue(undefined)
    const { user } = renderCard()
    // userEvent.setup() installs its own clipboard stub; override after setup.
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await user.click(await screen.findByRole('button', { name: 'Link und Code kopieren' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const text = writeText.mock.calls[0][0] as string
    expect(text).toBe(parentCodeShareText('Gruppe Nord', '123456'))
    expect(text).toContain('Gruppe Nord')
    expect(text).toContain('123-456')
    expect(text).toContain('https://rom2028-app.deltacorelabs.de/e/123456')
    expect(text).not.toContain('Ich bin Elternteil')
    expect(await screen.findByText('✓ Kopiert')).toBeInTheDocument()
  })

  it('zeigt den Elternlink zum Nachlesen', async () => {
    fetchCode.mockResolvedValue('123456')
    renderCard()
    expect(await screen.findByText('https://rom2028-app.deltacorelabs.de/e/123456')).toBeInTheDocument()
  })

  it('bietet „Teilen“ nur an, wenn der Browser teilen kann', async () => {
    fetchCode.mockResolvedValue('123456')
    renderCard()
    await screen.findByText('123-456')
    expect(screen.queryByRole('button', { name: 'Teilen' })).not.toBeInTheDocument()
  })

  it('teilt Link und Code über navigator.share', async () => {
    fetchCode.mockResolvedValue('123456')
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    try {
      const { user } = renderCard()
      await user.click(await screen.findByRole('button', { name: 'Teilen' }))
      await waitFor(() => expect(share).toHaveBeenCalledWith({ text: parentCodeShareText('Gruppe Nord', '123456') }))
    } finally {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    }
  })

  it('zeigt bei 403 beim Laden gar nichts an und erzeugt nichts', async () => {
    fetchCode.mockRejectedValue(new ApiError('Forbidden', 403))
    const { container } = renderCard()
    await waitFor(() => expect(fetchCode).toHaveBeenCalled())
    await waitFor(() => expect(screen.queryByText('Lade…')).not.toBeInTheDocument())
    expect(container).toBeEmptyDOMElement()
    expect(createIfMissing).not.toHaveBeenCalled()
  })

  it('blendet die Karte auch aus, wenn die Auto-Erzeugung 403 liefert', async () => {
    fetchCode.mockResolvedValue(null)
    createIfMissing.mockRejectedValue(new ApiError('Forbidden', 403))
    const { container } = renderCard()
    await waitFor(() => expect(createIfMissing).toHaveBeenCalled())
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })
})
