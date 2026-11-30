import type { PostArchiveResult, PostLockResult } from '../../../shared/review/contracts'

export function setPostLock(postPublicId: string, locked: boolean) {
  return $fetch<PostLockResult>(`/api/feedback/posts/${encodeURIComponent(postPublicId)}/lock`, {
    method: 'PUT',
    body: { locked },
    retry: 0,
  })
}

export function archivePost(postPublicId: string) {
  return $fetch<PostArchiveResult>(
    `/api/feedback/posts/${encodeURIComponent(postPublicId)}/archive`,
    {
      method: 'POST',
      body: {},
      retry: 0,
    },
  )
}
