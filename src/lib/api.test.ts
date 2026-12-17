import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getAuth = vi.fn()
vi.mock('firebase/auth', () => ({ getAuth: () => getAuth() }))

async function loadClient(apiUrl?: string) {
  vi.resetModules()
  vi.stubEnv('VITE_API_URL', apiUrl ?? '')
  return (await import('./api')).apiClient
}

const okAdapter: AxiosAdapter = async config => ({ data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config })

function failingAdapter(status: number, data: unknown): AxiosAdapter {
  return async config => {
    throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, null, {
      status, statusText: '', data, headers: {}, config,
    })
  }
}

describe('apiClient', () => {
  beforeEach(() => {
    getAuth.mockReset()
    vi.unstubAllEnvs()
  })

  describe('baseURL', () => {
    it('entfernt einen abschließenden Slash', async () => {
      const client = await loadClient('https://api.example.test/')
      expect(client.defaults.baseURL).toBe('https://api.example.test')
    })
    it('lässt URLs ohne Slash unverändert', async () => {
      const client = await loadClient('https://api.example.test')
      expect(client.defaults.baseURL).toBe('https://api.example.test')
    })
  })

  describe('Auth-Header', () => {
    it('setzt Bearer-Token des angemeldeten Nutzers', async () => {
      getAuth.mockReturnValue({ currentUser: { getIdToken: vi.fn().mockResolvedValue('tok-123') } })
      const client = await loadClient('https://api.example.test')
      let seen: InternalAxiosRequestConfig | undefined
      await client.get('/v1/users/me', { adapter: async config => { seen = config; return okAdapter(config) } })
      expect(seen?.headers.Authorization).toBe('Bearer tok-123')
    })

    it('holt das Token pro Request neu (Token-Refresh)', async () => {
      const getIdToken = vi.fn().mockResolvedValueOnce('t1').mockResolvedValueOnce('t2')
      getAuth.mockReturnValue({ currentUser: { getIdToken } })
      const client = await loadClient('https://api.example.test')
      const headers: unknown[] = []
      const adapter: AxiosAdapter = async config => { headers.push(config.headers.Authorization); return okAdapter(config) }
      await client.get('/a', { adapter })
      await client.get('/b', { adapter })
      expect(headers).toEqual(['Bearer t1', 'Bearer t2'])
    })

    it('sendet ohne angemeldeten Nutzer keinen Authorization-Header', async () => {
      getAuth.mockReturnValue({ currentUser: null })
      const client = await loadClient('https://api.example.test')
      let seen: InternalAxiosRequestConfig | undefined
      await client.get('/v1/public', { adapter: async config => { seen = config; return okAdapter(config) } })
      expect(seen?.headers.Authorization).toBeUndefined()
    })
  })

  describe('Fehlerbehandlung', () => {
    beforeEach(() => getAuth.mockReturnValue({ currentUser: null }))

    it('reicht die Server-Fehlermeldung (data.error) als Error weiter', async () => {
      const client = await loadClient('https://api.example.test')
      await expect(client.get('/x', { adapter: failingAdapter(400, { error: 'Ungültige Eingabe' }) }))
        .rejects.toThrow('Ungültige Eingabe')
    })

    it('401: wird als Error mit Server-Meldung abgelehnt', async () => {
      const client = await loadClient('https://api.example.test')
      const promise = client.get('/v1/users/me', { adapter: failingAdapter(401, { error: 'Unauthorized' }) })
      await expect(promise).rejects.toBeInstanceOf(Error)
      await expect(promise).rejects.toThrow('Unauthorized')
    })

    it('behält den HTTP-Status am Fehler (für Retry-Entscheidungen)', async () => {
      const client = await loadClient('https://api.example.test')
      const err = await client.get('/x', { adapter: failingAdapter(401, { error: 'Unauthorized' }) }).catch((e: unknown) => e)
      expect((err as { status?: number }).status).toBe(401)
      expect((err as { response?: { status: number } }).response?.status).toBe(401)
    })

    it('behält den Antwort-Body am Fehler (z. B. distance_meters beim Quiz-Freischalten)', async () => {
      const client = await loadClient('https://api.example.test')
      const body = { error: 'Zu weit entfernt', distance_meters: 312, radius_meters: 75 }
      const err = await client.post('/v1/quiz/stations/s/unlock', {}, { adapter: failingAdapter(403, body) }).catch((e: unknown) => e)
      expect((err as { data?: unknown }).data).toEqual(body)
    })

    it('401 ohne Body: fällt auf die Axios-Meldung zurück', async () => {
      const client = await loadClient('https://api.example.test')
      await expect(client.get('/x', { adapter: failingAdapter(401, undefined) }))
        .rejects.toThrow('Request failed with status code 401')
    })

    it('Netzwerkfehler ohne Response: nutzt error.message', async () => {
      const client = await loadClient('https://api.example.test')
      const adapter: AxiosAdapter = async config => { throw new AxiosError('Network Error', 'ERR_NETWORK', config) }
      await expect(client.get('/x', { adapter })).rejects.toThrow('Network Error')
    })

    it('Erfolgreiche Antworten bleiben unverändert', async () => {
      const client = await loadClient('https://api.example.test')
      const res = await client.get('/x', { adapter: okAdapter })
      expect(res.data).toEqual({ ok: true })
    })
  })
})
