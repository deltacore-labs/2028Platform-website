import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeUser } from '../test/fixtures'

type Listener = (user: { uid: string } | null) => Promise<void>
let listener: Listener
const unsubscribe = vi.fn()
const authMock = vi.hoisted(() => ({ currentUser: null as { uid: string } | null }))

vi.mock('firebase/auth', () => ({
  onIdTokenChanged: (_auth: unknown, cb: Listener) => { listener = cb; return unsubscribe },
}))
vi.mock('../lib/firebase', () => ({ auth: authMock }))

const get = vi.fn()
vi.mock('../lib/api', () => ({ apiClient: { get: (...a: unknown[]) => get(...a) } }))

const cancelQueries = vi.fn().mockResolvedValue(undefined)
const clear = vi.fn()
vi.mock('../lib/queryClient', () => ({ queryClient: { cancelQueries: () => cancelQueries(), clear: () => clear() } }))

import { AuthProvider, useAuth } from './AuthContext'

function Probe() {
  const { firebaseUser, appUser, loading } = useAuth()
  return <div>{loading ? 'loading' : `uid=${firebaseUser?.uid ?? '-'} role=${appUser?.role ?? '-'}`}</div>
}

async function emit(user: { uid: string } | null) {
  authMock.currentUser = user
  await act(async () => { await listener(user) })
}

describe('AuthProvider', () => {
  let view: ReturnType<typeof render>
  beforeEach(() => {
    get.mockReset(); cancelQueries.mockClear(); clear.mockClear(); unsubscribe.mockClear()
    authMock.currentUser = null
    view = render(<AuthProvider><Probe /></AuthProvider>)
  })

  it('startet im Ladezustand', () => {
    expect(screen.getByText('loading')).toBeInTheDocument()
  })

  it('Login: lädt das App-Profil von /v1/users/me', async () => {
    get.mockResolvedValue({ data: makeUser('leader', { uid: 'u1' }) })
    await emit({ uid: 'u1' })
    expect(get).toHaveBeenCalledWith('/v1/users/me')
    await waitFor(() => expect(screen.getByText('uid=u1 role=leader')).toBeInTheDocument())
  })

  it('leert beim Wechsel den Query-Cache (kein Datenleck zwischen Nutzern)', async () => {
    get.mockResolvedValue({ data: makeUser('admin', { uid: 'u1' }) })
    await emit({ uid: 'u1' })
    expect(cancelQueries).toHaveBeenCalled()
    expect(clear).toHaveBeenCalled()
  })

  it('Logout: entfernt Nutzer und Profil, leert den Cache, ruft die API nicht', async () => {
    get.mockResolvedValue({ data: makeUser('admin', { uid: 'u1' }) })
    await emit({ uid: 'u1' })
    get.mockClear(); clear.mockClear()
    await emit(null)
    expect(screen.getByText('uid=- role=-')).toBeInTheDocument()
    expect(clear).toHaveBeenCalled()
    expect(get).not.toHaveBeenCalled()
  })

  it('Profil-Fehler (z. B. 401/500): Firebase-Nutzer bleibt, appUser ist null', async () => {
    get.mockRejectedValue(new Error('Unauthorized'))
    await emit({ uid: 'u1' })
    expect(screen.getByText('uid=u1 role=-')).toBeInTheDocument()
  })

  it('verwirft eine veraltete Profil-Antwort, wenn inzwischen ein anderer Nutzer angemeldet ist', async () => {
    let resolveFirst: (v: unknown) => void = () => {}
    get.mockImplementationOnce(() => new Promise(r => { resolveFirst = r }))
    authMock.currentUser = { uid: 'u1' }
    const first = act(async () => { await listener({ uid: 'u1' }) })
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1))
    // Nutzer wechselt, bevor die erste Antwort eintrifft
    authMock.currentUser = { uid: 'u2' }
    resolveFirst({ data: makeUser('admin', { uid: 'u1' }) })
    await first
    expect(screen.queryByText(/role=admin/)).not.toBeInTheDocument()
  })

  it('meldet den Listener beim Unmount ab', () => {
    expect(unsubscribe).not.toHaveBeenCalled()
    view.unmount()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })
})
