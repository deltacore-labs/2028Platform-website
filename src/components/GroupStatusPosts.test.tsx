import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'

const fetchPosts = vi.fn()
const deletePost = vi.fn()
const fetchImage = vi.fn()
vi.mock('../api/status', () => ({
  fetchGroupStatusPosts: (...a: unknown[]) => fetchPosts(...a),
  deleteGroupStatusPost: (...a: unknown[]) => deletePost(...a),
  fetchStatusImage: (...a: unknown[]) => fetchImage(...a),
}))

import { GroupStatusPosts } from './GroupStatusPosts'

const createObjectURL = vi.fn()
const revokeObjectURL = vi.fn()

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const utils = render(
    <QueryClientProvider client={client}>
      <GroupStatusPosts groupId="g1" groupName="Gruppe Nord" />
    </QueryClientProvider>,
  )
  return { ...utils, user: userEvent.setup() }
}

beforeEach(() => {
  fetchPosts.mockReset()
  deletePost.mockReset()
  fetchImage.mockReset()
  createObjectURL.mockReset().mockReturnValue('blob:foto-1')
  revokeObjectURL.mockReset()
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))
})
afterEach(() => vi.unstubAllGlobals())

const TEXT_POST = { id: 'p1', text: 'Wir sind gut angekommen', createdAt: 1_767_000_000 }
const IMAGE_POST = { id: 'p2', text: 'Mit Foto', createdAt: 1_767_000_100, imageId: 'img1' }

describe('GroupStatusPosts', () => {
  it('zeigt Leerzustand ohne Posts', async () => {
    fetchPosts.mockResolvedValue([])
    renderCard()
    expect(await screen.findByText('Heute keine Meldungen.')).toBeInTheDocument()
  })

  it('zeigt Text und Uhrzeit; ohne imageId wird kein Foto geladen', async () => {
    fetchPosts.mockResolvedValue([TEXT_POST])
    renderCard()
    expect(await screen.findByText('Wir sind gut angekommen')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(fetchImage).not.toHaveBeenCalled()
  })

  it('lädt das Foto als Blob und zeigt es über die Object-URL', async () => {
    fetchPosts.mockResolvedValue([IMAGE_POST])
    fetchImage.mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }))
    renderCard()
    const img = await screen.findByRole('img', { name: 'Foto zur Meldung' })
    expect(img).toHaveAttribute('src', 'blob:foto-1')
    expect(fetchImage).toHaveBeenCalledWith('g1', 'img1')
  })

  it('zeigt einen Platzhalter, wenn das Foto nicht geladen werden kann, der Post bleibt sichtbar', async () => {
    fetchPosts.mockResolvedValue([IMAGE_POST])
    fetchImage.mockRejectedValue(new ApiError('Nicht gefunden', 404))
    renderCard()
    expect(await screen.findByText('Foto nicht verfügbar')).toBeInTheDocument()
    expect(screen.getByText('Mit Foto')).toBeInTheDocument()
  })

  it('gibt die Object-URL beim Unmount frei', async () => {
    fetchPosts.mockResolvedValue([IMAGE_POST])
    fetchImage.mockResolvedValue(new Blob(['x']))
    const { unmount } = renderCard()
    await screen.findByRole('img', { name: 'Foto zur Meldung' })
    unmount()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:foto-1')
  })

  it('löscht erst nach Bestätigung und lädt die Liste neu', async () => {
    fetchPosts.mockResolvedValueOnce([TEXT_POST]).mockResolvedValue([])
    deletePost.mockResolvedValue(undefined)
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Meldung löschen' }))
    expect(deletePost).not.toHaveBeenCalled()
    expect(screen.getByText('Meldung wirklich löschen?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Endgültig löschen' }))
    await waitFor(() => expect(deletePost).toHaveBeenCalledWith('g1', 'p1'))
    expect(await screen.findByText('Heute keine Meldungen.')).toBeInTheDocument()
  })

  it('Abbrechen verwirft die Löschabfrage', async () => {
    fetchPosts.mockResolvedValue([TEXT_POST])
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Meldung löschen' }))
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByText('Meldung wirklich löschen?')).not.toBeInTheDocument()
    expect(deletePost).not.toHaveBeenCalled()
  })

  it('zeigt bei 403 eine Meldung und lässt den Post stehen', async () => {
    fetchPosts.mockResolvedValue([TEXT_POST])
    deletePost.mockRejectedValue(new ApiError('Forbidden', 403))
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Meldung löschen' }))
    await user.click(screen.getByRole('button', { name: 'Endgültig löschen' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Dafür fehlt die Berechtigung.')
    expect(screen.getByText('Wir sind gut angekommen')).toBeInTheDocument()
  })

  it('zeigt einen Ladefehler mit „Erneut versuchen“', async () => {
    fetchPosts.mockRejectedValueOnce(new ApiError('Serverfehler', 500)).mockResolvedValue([])
    const { user } = renderCard()
    expect(await screen.findByRole('alert')).toHaveTextContent('Serverfehler')
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByText('Heute keine Meldungen.')).toBeInTheDocument()
  })
})
