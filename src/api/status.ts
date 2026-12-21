import { apiClient } from '../lib/api'

export type StatusPost = { id: string; text: string; createdAt: number; imageId?: string }

const base = (groupId: string) => `/v1/groups/${encodeURIComponent(groupId)}`

// Der Worker liefert nur die Posts seit Mitternacht (Rom).
export const fetchGroupStatusPosts = (groupId: string) =>
  apiClient.get<{ posts: StatusPost[] }>(`${base(groupId)}/status`).then(r => r.data.posts)

export const deleteGroupStatusPost = (groupId: string, postId: string) =>
  apiClient.delete(`${base(groupId)}/status/${encodeURIComponent(postId)}`).then(() => undefined)

// Das Foto braucht den Auth-Header und wird deshalb als Blob geladen, nicht per <img src>.
export const fetchStatusImage = (groupId: string, imageId: string) =>
  apiClient
    .get<Blob>(`${base(groupId)}/status-images/${encodeURIComponent(imageId)}`, { responseType: 'blob' })
    .then(r => r.data)
