import { apiClient } from '../lib/api'

export interface Tag {
  id: string
  name: string
  dioceseId?: string
  createdBy: string
  createdAt: string
}

export const fetchTags = () =>
  apiClient
    .get<{ tags: Tag[] }>('/v1/tags')
    .then(r => r.data.tags)

export const createTag = (name: string) =>
  apiClient
    .post<{ tag: Tag }>('/v1/tags', { name })
    .then(r => r.data.tag)

export const deleteTag = (tagId: string) =>
  apiClient.delete(`/v1/tags/${tagId}`).then(r => r.data)

export const assignTagsToUser = (uid: string, tagIds: string[]) =>
  apiClient.put(`/v1/users/${uid}/tags`, { tag_ids: tagIds }).then(r => r.data)
