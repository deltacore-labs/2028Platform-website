import { AxiosError, type AxiosAdapter } from 'axios'
import { describe, expect, it, vi } from 'vitest'

vi.mock('firebase/auth', () => ({ getAuth: () => ({ currentUser: null }) }))

import { apiClient } from './api'
import { queryClient } from './queryClient'

const retry = queryClient.getDefaultOptions().queries!.retry as (count: number, error: unknown) => boolean

// Echter Fehlerpfad: Axios-Fehler -> Response-Interceptor -> Fehler, den React Query sieht.
async function apiError(status: number) {
  const adapter: AxiosAdapter = async config => {
    throw new AxiosError(`HTTP ${status}`, 'ERR', config, null, { status, statusText: '', data: { error: 'x' }, headers: {}, config })
  }
  return apiClient.get('/x', { adapter }).then(() => { throw new Error('sollte fehlschlagen') }, (e: unknown) => e)
}

describe('QueryClient retry mit echten API-Fehlern', () => {
  it.each([400, 401, 403, 404, 422])('wiederholt HTTP %i nicht', async status => {
    expect(retry(0, await apiError(status))).toBe(false)
  })

  it.each([500, 502, 503])('wiederholt HTTP %i höchstens zweimal', async status => {
    const err = await apiError(status)
    expect(retry(0, err)).toBe(true)
    expect(retry(1, err)).toBe(true)
    expect(retry(2, err)).toBe(false)
  })

  it('wiederholt Netzwerkfehler (ohne Status)', () => {
    expect(retry(0, new Error('Network Error'))).toBe(true)
    expect(retry(2, new Error('Network Error'))).toBe(false)
  })
})
