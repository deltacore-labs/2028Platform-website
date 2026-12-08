import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserRole } from '../types'
import { makeUser } from '../test/fixtures'

const useAuth = vi.fn()
vi.mock('../context/AuthContext', () => ({ useAuth: () => useAuth() }))
vi.mock('./ForcePasswordChange', () => ({ ForcePasswordChange: () => <div>FORCE-PW</div> }))

import { ProtectedRoute } from './ProtectedRoute'

type Required = UserRole | 'emergency' | undefined

function renderRoute(requiredRole: Required) {
  return render(
    <MemoryRouter initialEntries={['/secret']}>
      <Routes>
        <Route path="/secret" element={<ProtectedRoute requiredRole={requiredRole}>GEHEIM</ProtectedRoute>} />
        <Route path="/login" element={<div>LOGIN-SEITE</div>} />
        <Route path="/admin/emergency" element={<div>NOTFALL-SEITE</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

function signedIn(role: UserRole | null, extra: Record<string, unknown> = {}) {
  useAuth.mockReturnValue({
    firebaseUser: { uid: 'u' },
    appUser: role ? makeUser(role, extra) : null,
    loading: false,
    refreshUser: vi.fn(),
  })
}

const ROLES: UserRole[] = ['participant', 'leader', 'miniteam', 'malteser', 'admin']

// Erwartete Zugriffsmatrix pro requiredRole
const ALLOWED: Record<Exclude<Required, undefined>, UserRole[]> = {
  participant: ROLES, // kein spezielles Gating im Code -> jeder Angemeldete
  admin: ['admin'],
  miniteam: ['miniteam', 'admin'],
  leader: ['leader', 'miniteam', 'admin'],
  malteser: ROLES,
  emergency: ['malteser', 'miniteam', 'admin'],
}

describe('ProtectedRoute', () => {
  beforeEach(() => useAuth.mockReset())

  it('zeigt während des Ladens einen Platzhalter, keinen Inhalt', () => {
    useAuth.mockReturnValue({ firebaseUser: null, appUser: null, loading: true })
    renderRoute('admin')
    expect(screen.getByText('Laden…')).toBeInTheDocument()
    expect(screen.queryByText('GEHEIM')).not.toBeInTheDocument()
    expect(screen.queryByText('LOGIN-SEITE')).not.toBeInTheDocument()
  })

  it('leitet nicht angemeldete Nutzer auf /login', () => {
    useAuth.mockReturnValue({ firebaseUser: null, appUser: null, loading: false })
    renderRoute(undefined)
    expect(screen.getByText('LOGIN-SEITE')).toBeInTheDocument()
    expect(screen.queryByText('GEHEIM')).not.toBeInTheDocument()
  })

  it('erzwingt Passwortwechsel vor jedem Inhalt', () => {
    signedIn('admin', { mustChangePassword: 1 })
    renderRoute('admin')
    expect(screen.getByText('FORCE-PW')).toBeInTheDocument()
    expect(screen.queryByText('GEHEIM')).not.toBeInTheDocument()
  })

  it.each(ROLES)('ohne requiredRole: %s darf rein', role => {
    signedIn(role)
    renderRoute(undefined)
    expect(screen.getByText('GEHEIM')).toBeInTheDocument()
  })

  describe.each(['admin', 'miniteam', 'leader', 'emergency'] as const)('requiredRole=%s', required => {
    it.each(ROLES)('Rolle %s', role => {
      signedIn(role)
      renderRoute(required)
      const allowed = ALLOWED[required].includes(role)
      if (allowed) {
        expect(screen.getByText('GEHEIM')).toBeInTheDocument()
      } else if (role === 'malteser' && required !== 'emergency') {
        // Malteser werden von gesperrten Seiten in den Notfallbereich umgeleitet
        expect(screen.getByText('NOTFALL-SEITE')).toBeInTheDocument()
        expect(screen.queryByText('GEHEIM')).not.toBeInTheDocument()
      } else {
        expect(screen.getByText('Zugriff verweigert')).toBeInTheDocument()
        expect(screen.queryByText('GEHEIM')).not.toBeInTheDocument()
      }
    })
  })

  it.each(['admin', 'miniteam', 'leader', 'emergency'] as const)(
    'requiredRole=%s: fehlendes appUser-Profil (API-Fehler) verweigert Zugriff',
    required => {
      signedIn(null)
      renderRoute(required)
      expect(screen.getByText('Zugriff verweigert')).toBeInTheDocument()
      expect(screen.queryByText('GEHEIM')).not.toBeInTheDocument()
    },
  )
})
