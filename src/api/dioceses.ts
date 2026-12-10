import { apiClient } from '../lib/api'
import type { Diocese } from '../types'
import type { ThemeId } from '../theme/themes'

export const fetchDioceses = () =>
  apiClient.get<Diocese[]>('/v1/dioceses').then(r => r.data)

export const createDiocese = (id: string, name: string) =>
  apiClient.post<Diocese>('/v1/dioceses', { id, name }).then(r => r.data)

export const updateDiocese = (id: string, name: string) =>
  apiClient.put<Diocese>(`/v1/dioceses/${id}`, { name }).then(r => r.data)

export const deleteDiocese = (id: string) =>
  apiClient.delete(`/v1/dioceses/${id}`).then(r => r.data)

export const reorderDioceses = (order: { id: string; sortOrder: number }[]) =>
  apiClient.patch('/v1/dioceses/order', { order }).then(r => r.data)

/** Design des Bistums setzen – nur der Bistums-Admin dieses Bistums darf das (der globale Admin nicht). */
export const updateDioceseTheme = (id: string, theme: ThemeId, accent: string | null) =>
  apiClient.put<{ id: string; theme: NonNullable<Diocese['theme']> }>(`/v1/dioceses/${id}/theme`, { theme, accent }).then(r => r.data)
