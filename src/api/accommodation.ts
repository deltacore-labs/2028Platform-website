import { apiClient } from '../lib/api'
import type { Accommodation } from '../lib/accommodation'

const path = (groupId: string) => `/v1/groups/${encodeURIComponent(groupId)}/accommodation`

export const fetchAccommodation = (groupId: string) =>
  apiClient.get<Accommodation>(path(groupId)).then(r => r.data)

export const saveAccommodation = (groupId: string, value: Accommodation) =>
  apiClient.put<Accommodation>(path(groupId), value).then(r => r.data)
