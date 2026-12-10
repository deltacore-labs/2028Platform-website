import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppUser, Diocese } from '../types'

let authUser: Partial<AppUser> | null
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ appUser: authUser, firebaseUser: authUser ? {} : null, loading: false, refreshUser: async () => {} }),
}))

let dioceseList: Diocese[]
const updateDioceseTheme = vi.fn()
vi.mock('../api/dioceses', () => ({
  fetchDioceses: () => Promise.resolve(dioceseList),
  updateDioceseTheme: (...args: unknown[]) => updateDioceseTheme(...args),
}))

import { ThemeProvider } from '../context/ThemeContext'
import { AppearancePage } from './AppearancePage'

const root = document.documentElement

function renderPage(path = '/admin/appearance', page = true) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <ThemeProvider>{page && <AppearancePage />}</ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const diocesan: Partial<AppUser> = { uid: 'u1', role: 'miniteam', dioceseId: 'mainz', isDioceseAdmin: true }

beforeEach(() => {
  localStorage.clear()
  root.removeAttribute('style')
  root.removeAttribute('data-theme')
  updateDioceseTheme.mockReset()
  updateDioceseTheme.mockResolvedValue({})
  authUser = diocesan
  dioceseList = [
    { id: 'mainz', name: 'Mainz', sortOrder: 1, theme: null },
    { id: 'koeln', name: 'Köln', sortOrder: 2, theme: { theme: 'uber', accent: null } },
  ]
})

describe('Design pro Bistum', () => {
  it('zeigt Personen eines Bistums das Design ihres Bistums', async () => {
    authUser = { uid: 'u2', role: 'leader', dioceseId: 'koeln' }
    renderPage('/admin/overview', false)
    await waitFor(() => expect(root.dataset.theme).toBe('uber'))
  })

  it('gibt dem globalen Admin (ohne Bistum) das Standard-Design', async () => {
    authUser = { uid: 'g', role: 'admin', dioceseId: null }
    renderPage('/admin/overview', false)
    await waitFor(() => expect(root.dataset.theme).toBe('sap'))
  })

  it('lässt die Startseite beim SAP-Design', async () => {
    authUser = { uid: 'u2', role: 'leader', dioceseId: 'koeln' }
    renderPage('/', false)
    await waitFor(() => expect(root.dataset.theme).toBe('sap'))
  })
})

describe('AppearancePage', () => {
  it.each([
    ['dem globalen Admin', { uid: 'g', role: 'admin', dioceseId: null, isDioceseAdmin: false }],
    ['normalem Miniteam', { uid: 'm', role: 'miniteam', dioceseId: 'mainz', isDioceseAdmin: false }],
    ['der Gruppenleitung', { uid: 'l', role: 'leader', dioceseId: 'mainz' }],
  ] as const)('ist für %s nicht bedienbar', (_name, user) => {
    authUser = user
    renderPage()
    expect(screen.getByRole('alert')).toHaveTextContent(/Bistums-Admin/)
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Speichern' })).not.toBeInTheDocument()
  })

  it('zeigt dem Bistums-Admin eine Vorschau und speichert erst auf Klick', async () => {
    renderPage()
    expect(await screen.findByText(/das Bistum Mainz/)).toBeInTheDocument()
    const save = screen.getByRole('button', { name: 'Speichern' })
    expect(save).toBeDisabled()

    await userEvent.click(screen.getByRole('radio', { name: /mydealz/ }))
    expect(root.dataset.theme).toBe('mydealz')
    expect(updateDioceseTheme).not.toHaveBeenCalled()
    expect(screen.getByText(/noch nicht gespeichert/)).toBeInTheDocument()

    await userEvent.click(save)
    await waitFor(() => expect(updateDioceseTheme).toHaveBeenCalledWith('mainz', 'mydealz', null))
  })

  it('speichert eine Akzentfarbe', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Violett' }))
    expect(root.style.getPropertyValue('--c-primary')).toBe('109 40 217')
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(updateDioceseTheme).toHaveBeenCalledWith('mainz', 'sap', '#6d28d9'))
  })

  it('lehnt eine zu helle Hex-Farbe mit Hinweis ab und übernimmt sie nicht', async () => {
    renderPage()
    await userEvent.type(await screen.findByLabelText('Akzentfarbe als Hex-Wert'), '#ffff00')
    expect(screen.getByRole('alert')).toHaveTextContent(/Zu hell/)
    expect(screen.getByRole('button', { name: 'Speichern' })).toBeDisabled()
  })

  it('meldet ungültige Eingaben erst, wenn sie vollständig sind', async () => {
    renderPage()
    const input = await screen.findByLabelText('Akzentfarbe als Hex-Wert')
    await userEvent.type(input, '#12')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await userEvent.type(input, 'zzzz')
    expect(screen.getByRole('alert')).toHaveTextContent(/#rrggbb/)
  })

  it('zeigt einen Fehler, wenn das Backend das Speichern ablehnt', async () => {
    updateDioceseTheme.mockRejectedValue(new Error('Forbidden'))
    renderPage()
    await userEvent.click(await screen.findByRole('radio', { name: /Gamma/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText(/Speichern fehlgeschlagen: Forbidden/)).toBeInTheDocument()
  })
})
