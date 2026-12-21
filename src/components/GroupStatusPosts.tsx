import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteGroupStatusPost, fetchGroupStatusPosts, fetchStatusImage, type StatusPost } from '../api/status'
import { friendlyApiError } from '../lib/apiError'

export const statusPostsQueryKey = (groupId: string) => ['group-status-posts', groupId] as const

function formatTime(unixSeconds: number) {
  return new Date(unixSeconds * 1000).toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Rome',
  })
}

function StatusImage({ groupId, imageId }: { groupId: string; imageId: string }) {
  const { data: blob, isLoading, error } = useQuery({
    queryKey: ['group-status-image', groupId, imageId],
    queryFn: () => fetchStatusImage(groupId, imageId),
    retry: false,
    staleTime: Infinity,
  })
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!blob) return
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => {
      URL.revokeObjectURL(objectUrl)
      setUrl(null)
    }
  }, [blob])

  if (error) return <p className="mt-2 text-[13px] text-muted">Foto nicht verfügbar</p>
  if (isLoading || !url) return <p className="mt-2 text-[13px] text-muted">Foto wird geladen…</p>
  return (
    <img
      src={url}
      alt="Foto zur Meldung"
      className="mt-2 max-h-64 rounded-lg border border-hairline bg-white object-contain"
    />
  )
}

export function GroupStatusPosts({ groupId, groupName }: { groupId: string; groupName: string }) {
  const queryClient = useQueryClient()
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const { data: posts = [], isLoading, error, refetch } = useQuery({
    queryKey: statusPostsQueryKey(groupId),
    queryFn: () => fetchGroupStatusPosts(groupId),
    retry: false,
  })

  const deleteMutation = useMutation({
    mutationFn: (postId: string) => deleteGroupStatusPost(groupId, postId),
    onSuccess: () => {
      setConfirmId(null)
      return queryClient.invalidateQueries({ queryKey: statusPostsQueryKey(groupId) })
    },
  })

  const buttonSecondary =
    'text-[13px] text-muted hover:text-[#dc2626] transition-colors px-2.5 py-1.5 rounded-lg hover:bg-red-50'

  return (
    <section aria-label={`Heutige Meldungen der Gruppe ${groupName}`}>
      <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-3">Heutige Meldungen</p>

      {isLoading && <p className="text-muted text-[14px]">Lade…</p>}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[#dc2626] flex items-center justify-between gap-3">
          <span>{friendlyApiError(error, 'Die Meldungen konnten nicht geladen werden.')}</span>
          <button onClick={() => refetch()} className="underline underline-offset-2 shrink-0">Erneut versuchen</button>
        </div>
      )}

      {!isLoading && !error && posts.length === 0 && <p className="text-muted text-[14px]">Heute keine Meldungen.</p>}

      {!error && posts.length > 0 && (
        <ul className="space-y-2">
          {posts.map((post: StatusPost) => (
            <li key={post.id} className="rounded-lg bg-canvas px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-muted text-[12px]">{formatTime(post.createdAt)} Uhr</p>
                  <p className="text-body text-[15px] whitespace-pre-wrap break-words">{post.text}</p>
                </div>
                {confirmId !== post.id && (
                  <button
                    onClick={() => { deleteMutation.reset(); setConfirmId(post.id) }}
                    aria-label="Meldung löschen"
                    className={`${buttonSecondary} shrink-0`}
                  >
                    Löschen
                  </button>
                )}
              </div>
              {post.imageId && <StatusImage groupId={groupId} imageId={post.imageId} />}
              {confirmId === post.id && (
                <div role="alertdialog" aria-label="Meldung wirklich löschen?" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                  <p className="text-ink text-[14px] mb-3">Meldung wirklich löschen?</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => deleteMutation.mutate(post.id)}
                      disabled={deleteMutation.isPending}
                      className="text-[13px] bg-red-50 hover:bg-red-100 disabled:opacity-50 text-[#dc2626] border border-red-200 px-3 py-1.5 rounded-pill transition-colors font-medium"
                    >
                      {deleteMutation.isPending ? '…' : 'Endgültig löschen'}
                    </button>
                    <button
                      onClick={() => setConfirmId(null)}
                      disabled={deleteMutation.isPending}
                      className="text-[13px] text-muted hover:text-ink transition-colors px-2 py-1.5"
                    >
                      Abbrechen
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {deleteMutation.error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[#dc2626]">
          {friendlyApiError(deleteMutation.error, 'Die Meldung konnte nicht gelöscht werden.')}
        </p>
      )}
    </section>
  )
}
