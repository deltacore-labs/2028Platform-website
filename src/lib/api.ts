import axios from 'axios'
import { getAuth } from 'firebase/auth'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL?.replace(/\/$/, ''),
})

apiClient.interceptors.request.use(async (config) => {
  const user = getAuth().currentUser
  if (user) {
    const token = await user.getIdToken()
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

/** Fehler mit lesbarer Meldung; behält den HTTP-Status, damit z. B. der QueryClient 4xx nicht wiederholt. */
export class ApiError extends Error {
  readonly status?: number
  readonly response?: { status: number }

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    if (status !== undefined) this.response = { status }
  }
}

apiClient.interceptors.response.use(
  response => response,
  error => {
    const msg = error.response?.data?.error ?? error.message
    return Promise.reject(new ApiError(msg, error.response?.status))
  },
)
