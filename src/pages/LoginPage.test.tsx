import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const signInWithEmailAndPassword = vi.fn()
vi.mock('firebase/auth', () => ({ signInWithEmailAndPassword: (...a: unknown[]) => signInWithEmailAndPassword(...a) }))
vi.mock('../lib/firebase', () => ({ auth: { name: 'auth-mock' } }))
const signInWithPasskey = vi.fn()
vi.mock('../lib/passkey', () => ({ signInWithPasskey: () => signInWithPasskey() }))

vi.mock('../context/ThemeContext', () => ({
  useTheme: () => ({ colorSchemePreference: 'system', setColorSchemePreference: vi.fn() }),
}))

import { LoginPage } from './LoginPage'

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin" element={<div>ADMIN-BEREICH</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function fillAndSubmit(email = 'a@b.de', password = 'geheim123') {
  const user = userEvent.setup()
  await user.type(screen.getByPlaceholderText('name@bistum.de'), email)
  await user.type(screen.getByPlaceholderText('••••••••'), password)
  await user.click(screen.getByRole('button', { name: 'Anmelden' }))
}

describe('LoginPage', () => {
  beforeEach(() => {
    signInWithEmailAndPassword.mockReset()
    signInWithPasskey.mockReset()
  })

  it('erfolgreicher Login ruft Firebase mit den Eingaben auf und führt nach /admin', async () => {
    signInWithEmailAndPassword.mockResolvedValue({})
    renderLogin()
    await fillAndSubmit('team@bistum.de', 'pw-12345')
    expect(signInWithEmailAndPassword).toHaveBeenCalledWith({ name: 'auth-mock' }, 'team@bistum.de', 'pw-12345')
    expect(await screen.findByText('ADMIN-BEREICH')).toBeInTheDocument()
  })

  it('falsche Zugangsdaten: zeigt eine allgemeine Fehlermeldung, bleibt auf /login', async () => {
    signInWithEmailAndPassword.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }))
    renderLogin()
    await fillAndSubmit()
    expect(await screen.findByText(/Login fehlgeschlagen/)).toBeInTheDocument()
    expect(screen.queryByText('ADMIN-BEREICH')).not.toBeInTheDocument()
    // Button ist nach dem Fehler wieder bedienbar
    expect(screen.getByRole('button', { name: 'Anmelden' })).toBeEnabled()
  })

  it('Fehlermeldung verrät nicht, ob E-Mail oder Passwort falsch war', async () => {
    signInWithEmailAndPassword.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/user-not-found' }))
    renderLogin()
    await fillAndSubmit()
    const msg = await screen.findByText(/Login fehlgeschlagen/)
    expect(msg.textContent).not.toMatch(/user-not-found|nicht gefunden/i)
  })

  it('Passkey-Login erfolgreich: führt nach /admin', async () => {
    signInWithPasskey.mockResolvedValue(undefined)
    renderLogin()
    await userEvent.setup().click(screen.getByRole('button', { name: /Mit Passkey anmelden/ }))
    expect(await screen.findByText('ADMIN-BEREICH')).toBeInTheDocument()
  })

  it('Passkey-Abbruch durch den Nutzer zeigt keinen Fehler', async () => {
    signInWithPasskey.mockRejectedValue(new Error('Vorgang abgebrochen'))
    renderLogin()
    await userEvent.setup().click(screen.getByRole('button', { name: /Mit Passkey anmelden/ }))
    await waitFor(() => expect(signInWithPasskey).toHaveBeenCalled())
    expect(screen.queryByText(/abgebrochen/)).not.toBeInTheDocument()
    expect(screen.queryByText('ADMIN-BEREICH')).not.toBeInTheDocument()
  })

  it('Passkey-Fehler wird angezeigt', async () => {
    signInWithPasskey.mockRejectedValue(new Error('Challenge konnte nicht geladen werden.'))
    renderLogin()
    await userEvent.setup().click(screen.getByRole('button', { name: /Mit Passkey anmelden/ }))
    expect(await screen.findByText('Challenge konnte nicht geladen werden.')).toBeInTheDocument()
  })

  it('bietet die Wahl der Darstellung (System, Hell, Dunkel) schon vor der Anmeldung an', () => {
    renderLogin()
    expect(screen.getByRole('radiogroup', { name: 'Darstellung' })).toBeInTheDocument()
  })
})
