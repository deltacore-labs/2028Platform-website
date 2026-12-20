import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserRole } from './types'
import { makeUser } from './test/fixtures'

const useAuth = vi.fn()
vi.mock('./context/AuthContext', () => ({
  useAuth: () => useAuth(),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))
vi.mock('./components/ForcePasswordChange', () => ({ ForcePasswordChange: () => <div>FORCE-PW</div> }))
vi.mock('./components/Layout', async () => {
  const { Outlet } = await import('react-router-dom')
  return { Layout: () => <Outlet /> }
})

const stub = (name: string) => ({ [name]: () => <div>PAGE:{name}</div> })
vi.mock('./pages/LoginPage', () => stub('LoginPage'))
vi.mock('./pages/LandingPage', () => stub('LandingPage'))
vi.mock('./pages/EmergencyPage', () => stub('EmergencyPage'))
vi.mock('./pages/AnnouncementsPage', () => stub('AnnouncementsPage'))
vi.mock('./pages/UsersPage', () => stub('UsersPage'))
vi.mock('./pages/GroupsPage', () => stub('GroupsPage'))
vi.mock('./pages/TagsPage', () => stub('TagsPage'))
vi.mock('./pages/ContactsPage', () => stub('ContactsPage'))
vi.mock('./pages/EventsPage', () => stub('EventsPage'))
vi.mock('./pages/OverviewPage', () => stub('OverviewPage'))
vi.mock('./pages/LegalPage', () => stub('LegalPage'))
vi.mock('./pages/AuditLogPage', () => stub('AuditLogPage'))
vi.mock('./pages/MatrixRoomsPage', () => stub('MatrixRoomsPage'))
vi.mock('./pages/QuizAdminPage', () => stub('QuizAdminPage'))
vi.mock('./pages/QuizPlayPage', () => stub('QuizPlayPage'))

import App from './App'

async function visit(path: string, role: UserRole | null) {
  window.history.pushState({}, '', path)
  useAuth.mockReturnValue({
    firebaseUser: role ? { uid: 'u' } : null,
    appUser: role ? makeUser(role) : null,
    loading: false,
    refreshUser: vi.fn(),
  })
  render(<App />)
}

const ROLES: UserRole[] = ['participant', 'leader', 'miniteam', 'malteser', 'admin']

// Pfad -> Seite + Rollen, die sie sehen dürfen
const ROUTES: [string, string, UserRole[]][] = [
  ['/admin/overview', 'OverviewPage', ['leader', 'miniteam', 'admin']],
  ['/admin/announcements', 'AnnouncementsPage', ['leader', 'miniteam', 'admin']],
  ['/admin/events', 'EventsPage', ['leader', 'miniteam', 'admin']],
  ['/admin/users', 'UsersPage', ['miniteam', 'admin']],
  ['/admin/groups', 'GroupsPage', ['miniteam', 'admin']],
  ['/admin/tags', 'TagsPage', ['miniteam', 'admin']],
  ['/admin/contacts', 'ContactsPage', ['miniteam', 'admin']],
  ['/admin/matrix', 'MatrixRoomsPage', ['miniteam', 'admin']],
  ['/admin/activity', 'AuditLogPage', ['admin']],
  ['/admin/quiz-tour', 'QuizAdminPage', ['miniteam', 'admin']],
  ['/admin/quiz-spielen', 'QuizPlayPage', ['participant', 'leader', 'miniteam', 'malteser', 'admin']],
  ['/admin/emergency', 'EmergencyPage', ['malteser', 'miniteam', 'admin']],
]

describe('App-Routing und Rollen-Gating', () => {
  beforeEach(() => useAuth.mockReset())

  it('öffentliche Seiten sind ohne Login erreichbar', async () => {
    await visit('/', null)
    expect(await screen.findByText('PAGE:LandingPage')).toBeInTheDocument()
  })

  it.each(['/admin', ...ROUTES.map(r => r[0])])('%s leitet ohne Login auf /login', async path => {
    await visit(path, null)
    expect(await screen.findByText('PAGE:LoginPage')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  describe.each(ROUTES)('%s', (path, page, allowed) => {
    it.each(ROLES)('Rolle %s', async role => {
      await visit(path, role)
      if (allowed.includes(role)) {
        expect(await screen.findByText(`PAGE:${page}`)).toBeInTheDocument()
      } else {
        // entweder "Zugriff verweigert" oder (Malteser) Umleitung auf den Notfallbereich
        if (role === 'malteser') {
          expect(await screen.findByText('PAGE:EmergencyPage')).toBeInTheDocument()
        } else {
          expect(await screen.findByText('Zugriff verweigert')).toBeInTheDocument()
        }
        expect(screen.queryByText(`PAGE:${page}`)).not.toBeInTheDocument()
      }
    })
  })

  it('/admin leitet Malteser zum Notfallbereich, alle anderen zur Übersicht', async () => {
    await visit('/admin', 'malteser')
    expect(await screen.findByText('PAGE:EmergencyPage')).toBeInTheDocument()
  })

  it('/admin leitet Leitende zur Übersicht', async () => {
    await visit('/admin', 'leader')
    expect(await screen.findByText('PAGE:OverviewPage')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/admin/overview')
  })

  it('unbekannte Pfade fallen auf die Startseite zurück', async () => {
    await visit('/gibt-es-nicht', null)
    expect(await screen.findByText('PAGE:LandingPage')).toBeInTheDocument()
  })
})
