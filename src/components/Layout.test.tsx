import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserRole } from '../types'
import { makeUser } from '../test/fixtures'

const useAuth = vi.fn()
vi.mock('../context/AuthContext', () => ({ useAuth: () => useAuth() }))
const signOut = vi.fn()
vi.mock('firebase/auth', () => ({ signOut: (...a: unknown[]) => signOut(...a) }))
vi.mock('../lib/firebase', () => ({ auth: { name: 'auth-mock' } }))
vi.mock('../api/emergency', () => ({ fetchEmergencyReports: vi.fn().mockResolvedValue([]) }))
vi.mock('./EmergencyAlert', () => ({ EmergencyAlert: () => null }))
vi.mock('../context/ThemeContext', () => ({
  useTheme: () => ({ colorSchemePreference: 'system', setColorSchemePreference: vi.fn() }),
}))
vi.mock('./ForcePasswordChange', () => ({ ForcePasswordChange: () => <div>FORCE-PW</div> }))

import { Layout } from './Layout'

function renderLayout(role: UserRole, extra: Record<string, unknown> = {}) {
  useAuth.mockReturnValue({ firebaseUser: { uid: 'u' }, appUser: makeUser(role, extra) })
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/admin/overview']}><Layout /></MemoryRouter>
    </QueryClientProvider>,
  )
}

const NAV = ['Übersicht', 'Notfälle', 'Ankündigungen', 'Veranstaltungen', 'Quiz-Tour', 'Quiz spielen', 'Nutzende', 'Gruppen', 'Tags', 'Kontakte', 'Matrix-Räume', 'Aktivitätsprotokoll']

const VISIBLE: Record<UserRole, string[]> = {
  participant: ['Quiz spielen'],
  leader: ['Übersicht', 'Ankündigungen', 'Veranstaltungen', 'Quiz spielen'],
  miniteam: ['Übersicht', 'Notfälle', 'Ankündigungen', 'Veranstaltungen', 'Quiz-Tour', 'Quiz spielen', 'Nutzende', 'Gruppen', 'Tags', 'Kontakte', 'Matrix-Räume'],
  malteser: ['Notfälle', 'Quiz spielen'],
  admin: NAV,
}

describe('Layout', () => {
  beforeEach(() => { signOut.mockReset(); useAuth.mockReset() })

  it('Logout-Button ruft Firebase signOut mit der App-Auth auf', async () => {
    renderLayout('admin')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Abmelden' }))
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(signOut).toHaveBeenCalledWith({ name: 'auth-mock' })
  })

  it('bietet die Wahl der Darstellung (System, Hell, Dunkel) in der Seitenleiste an', () => {
    renderLayout('admin')
    expect(screen.getByRole('radiogroup', { name: 'Darstellung' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio').map(r => r.getAttribute('aria-label'))).toEqual(['System', 'Hell', 'Dunkel'])
  })

  it.each(Object.keys(VISIBLE) as UserRole[])('Navigation für %s zeigt nur erlaubte Einträge', role => {
    renderLayout(role)
    for (const label of NAV) {
      const link = screen.queryAllByRole('link', { name: new RegExp(label) })
      if (VISIBLE[role].includes(label)) expect(link.length, `${label} sichtbar für ${role}`).toBeGreaterThan(0)
      else expect(link.length, `${label} versteckt für ${role}`).toBe(0)
    }
  })

  it('zeigt bei Passwortwechsel-Pflicht nur das Formular', () => {
    renderLayout('leader', { mustChangePassword: 1 })
    expect(screen.getByText('FORCE-PW')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abmelden' })).not.toBeInTheDocument()
  })
})
