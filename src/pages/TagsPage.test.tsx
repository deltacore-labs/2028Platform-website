import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppUser, Tag } from '../types'

const fetchTags = vi.fn()
const createTag = vi.fn()
const renameTag = vi.fn()
const deleteTag = vi.fn()
vi.mock('../api/tags', async () => {
  const actual = await vi.importActual<typeof import('../api/tags')>('../api/tags')
  return {
    ...actual,
    fetchTags: () => fetchTags(),
    createTag: (...a: unknown[]) => createTag(...a),
    renameTag: (...a: unknown[]) => renameTag(...a),
    deleteTag: (...a: unknown[]) => deleteTag(...a),
  }
})
const fetchAllUsers = vi.fn()
vi.mock('../api/users', () => ({ fetchAllUsers: () => fetchAllUsers() }))

import { TagsPage } from './TagsPage'

const tag = (id: string, name: string, groupId: string | null = null): Tag => ({
  id, name, groupId, createdBy: '', createdAt: '',
})
const person = (uid: string, tags: Tag[]): AppUser => ({ uid, name: uid, isAnonymous: false, tags } as AppUser)

const bus = tag('t1', 'Bus 16')
const leer = tag('t2', 'Küche')
const grp = tag('t3', 'Gruppe Nord', 'g1')
const rolle: Tag = { ...tag('role-leader', 'Leiter'), role: 'leader' }

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TagsPage />
    </QueryClientProvider>,
  )
}

function row(name: string) {
  return screen.getByText(name).closest('[data-testid="tag-row"]') as HTMLElement
}

describe('TagsPage', () => {
  beforeEach(() => {
    fetchTags.mockReset().mockResolvedValue([bus, leer, grp])
    fetchAllUsers.mockReset().mockResolvedValue([
      person('u1', [bus, grp]),
      person('u2', [bus]),
      person('u3', [grp]),
    ])
    createTag.mockReset().mockResolvedValue(tag('t9', 'Neu'))
    renameTag.mockReset().mockResolvedValue(tag('t1', 'Bus 17'))
    deleteTag.mockReset().mockResolvedValue({ success: true })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })

  it('zeigt Tags mit Personenzahl und sperrt Gruppen-Tags', async () => {
    renderPage()
    await screen.findByText('Bus 16')
    expect(within(row('Bus 16')).getByText('2 Personen')).toBeTruthy()
    expect(within(row('Küche')).getByText('0 Personen')).toBeTruthy()
    const groupRow = row('Gruppe Nord')
    expect(within(groupRow).getByText('Gruppen-Tag')).toBeTruthy()
    expect(within(groupRow).queryByRole('button', { name: /umbenennen/i })).toBeNull()
    expect(within(groupRow).queryByRole('button', { name: /löschen/i })).toBeNull()
  })

  it('kennzeichnet Rollen-Tags und sperrt sie', async () => {
    fetchTags.mockResolvedValue([bus, grp, rolle])
    renderPage()
    await screen.findByText('Leiter')
    const roleRow = row('Leiter')
    expect(within(roleRow).getByText('Rollen-Tag')).toBeTruthy()
    expect(within(roleRow).queryByRole('button', { name: /umbenennen/i })).toBeNull()
    expect(within(roleRow).queryByRole('button', { name: /löschen/i })).toBeNull()
    expect(screen.getByText('3 Tags · 1 selbst angelegt')).toBeTruthy()
  })

  it('legt einen Tag an', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Bus 16')
    await user.type(screen.getByPlaceholderText('Name des neuen Tags'), '  Neu  ')
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))
    await waitFor(() => expect(createTag).toHaveBeenCalledWith('Neu'))
  })

  it('benennt einen Tag um', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Bus 16')
    await user.click(within(row('Bus 16')).getByRole('button', { name: /umbenennen/i }))
    const input = screen.getByLabelText('Neuer Name für Bus 16')
    await user.clear(input)
    await user.type(input, 'Bus 17')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(renameTag).toHaveBeenCalledWith('t1', 'Bus 17'))
  })

  it('zeigt beim Umbenennen eine verständliche Meldung bei 404', async () => {
    renameTag.mockRejectedValue(Object.assign(new Error('Not Found'), { status: 404 }))
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Bus 16')
    await user.click(within(row('Bus 16')).getByRole('button', { name: /umbenennen/i }))
    const input = screen.getByLabelText('Neuer Name für Bus 16')
    await user.clear(input)
    await user.type(input, 'Bus 17')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText(/Umbenennen nicht möglich/)).toBeTruthy()
  })

  it('warnt beim Löschen eines Tags mit zugeordneten Personen', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Bus 16')
    await user.click(within(row('Bus 16')).getByRole('button', { name: /löschen/i }))
    expect(screen.getByText(/noch 2 Personen zugeordnet/)).toBeTruthy()
    expect(deleteTag).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Trotzdem löschen' }))
    await waitFor(() => expect(deleteTag).toHaveBeenCalledWith('t1'))
  })

  it('löscht einen unbenutzten Tag ohne Personen-Warnung', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Küche')
    await user.click(within(row('Küche')).getByRole('button', { name: /löschen/i }))
    expect(screen.queryByText(/Personen zugeordnet/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Löschen' }))
    await waitFor(() => expect(deleteTag).toHaveBeenCalledWith('t2'))
  })
})
