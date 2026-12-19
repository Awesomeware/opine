import type { PostArchiveResult, PostLockResult } from '../../../shared/review/contracts'

export function setPostLock(postPublicId: string, locked: boolean, note?: string) {
  return $fetch<PostLockResult>(`/api/feedback/posts/${encodeURIComponent(postPublicId)}/lock`, {
    method: 'PUT',
    body: { locked, note },
    retry: 0,
  })
}

export function archivePost(postPublicId: string, note?: string) {
  return $fetch<PostArchiveResult>(
    `/api/feedback/posts/${encodeURIComponent(postPublicId)}/archive`,
    {
      method: 'POST',
      body: { note },
      retry: 0,
    },
  )
}
