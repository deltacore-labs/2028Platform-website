import { apiClient } from '../lib/api'
import type { Tag } from '../types'

export const fetchTags = () =>
  apiClient
    .get<{ tags: Tag[] }>('/v1/tags')
    .then(r => r.data.tags)

export const createTag = (name: string) =>
  apiClient
    .post<{ tag: Tag }>('/v1/tags', { name })
    .then(r => r.data.tag)

export const deleteTag = (tagId: string) =>
  apiClient.delete(`/v1/tags/${tagId}`)

export const assignTagsToUser = (uid: string, tagIds: string[]) =>
  apiClient.put(`/v1/users/${uid}/tags`, { tagIds })
