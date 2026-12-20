import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'

const fetchCode = vi.fn()
const rotateCode = vi.fn()
const createIfMissing = vi.fn()
vi.mock('../api/groups', () => ({
  fetchGroupParentCode: (...a: unknown[]) => fetchCode(...a),
  rotateGroupParentCode: (...a: unknown[]) => rotateCode(...a),
  createGroupParentCodeIfMissing: (...a: unknown[]) => createIfMissing(...a),
}))

import { GroupParentCode } from './GroupParentCode'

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
})

describe('GroupParentCode', () => {
  it('zeigt vorhandenen Code als 1234-5678 ohne QR-Code und ohne Neuerzeugung', async () => {
    fetchCode.mockResolvedValue('12345678')
    renderCard()
    expect(await screen.findByText('1234-5678')).toBeInTheDocument()
    expect(screen.getByText('Elterncode')).toBeInTheDocument()
    expect(screen.getByLabelText('Elterncode 1 2 3 4 5 6 7 8')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(createIfMissing).not.toHaveBeenCalled()
  })

  it('erzeugt bei null genau einmal automatisch einen Code (ifMissing)', async () => {
    fetchCode.mockResolvedValue(null)
    createIfMissing.mockResolvedValue('11223344')
    renderCard()
    expect(await screen.findByText('1122-3344')).toBeInTheDocument()
    expect(createIfMissing).toHaveBeenCalledTimes(1)
    expect(createIfMissing).toHaveBeenCalledWith('g1')
    expect(rotateCode).not.toHaveBeenCalled()
  })

  it('bei Fehler der Auto-Erzeugung: Fehlerzustand, keine Schleife, „Erneut versuchen“ versucht es erneut', async () => {
    fetchCode.mockResolvedValue(null)
    createIfMissing.mockRejectedValueOnce(new ApiError('Server kaputt', 500)).mockResolvedValueOnce('11223344')
    const { user } = renderCard()
    expect(await screen.findByRole('alert')).toHaveTextContent('Server kaputt')
    expect(createIfMissing).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByText('1122-3344')).toBeInTheDocument()
    expect(createIfMissing).toHaveBeenCalledTimes(2)
  })

  it('bei Ladefehler: „Erneut versuchen“ lädt neu', async () => {
    fetchCode.mockRejectedValueOnce(new ApiError('Offline', 500)).mockResolvedValueOnce('12345678')
    const { user } = renderCard()
    expect(await screen.findByRole('alert')).toHaveTextContent('Offline')
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByText('1234-5678')).toBeInTheDocument()
    expect(createIfMissing).not.toHaveBeenCalled()
  })

  it('erneuert erst nach Bestätigung', async () => {
    fetchCode.mockResolvedValue('12345678')
    rotateCode.mockResolvedValue('87654321')
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Code erneuern' }))
    expect(rotateCode).not.toHaveBeenCalled()
    const dialog = screen.getByRole('alertdialog', { name: 'Neuen Elterncode erzeugen?' })
    expect(dialog).toHaveTextContent('Neuen Elterncode erzeugen?')
    expect(dialog).toHaveTextContent('Der bisherige Code funktioniert danach nicht mehr. Eltern, die schon verknüpft sind, bleiben es.')
    await user.click(screen.getByRole('button', { name: 'Neuen Code erzeugen' }))
    expect(await screen.findByText('8765-4321')).toBeInTheDocument()
    expect(rotateCode).toHaveBeenCalledTimes(1)
    expect(rotateCode).toHaveBeenCalledWith('g1')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('Abbrechen erneuert nicht', async () => {
    fetchCode.mockResolvedValue('12345678')
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Code erneuern' }))
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(rotateCode).not.toHaveBeenCalled()
    expect(screen.getByText('1234-5678')).toBeInTheDocument()
  })

  it('kopiert den Teilen-Text', async () => {
    fetchCode.mockResolvedValue('12345678')
    const writeText = vi.fn().mockResolvedValue(undefined)
    const { user } = renderCard()
    // userEvent.setup() installs its own clipboard stub; override after setup.
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await user.click(await screen.findByRole('button', { name: 'Kopieren' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(writeText).toHaveBeenCalledWith(
      'Elterncode für Gruppe Nord: 1234-5678. In der App beim ersten Start „Ich bin Elternteil“ antippen und den Code eingeben.',
    )
    expect(await screen.findByText('✓ Kopiert')).toBeInTheDocument()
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
