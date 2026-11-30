import type { FeedbackComment } from '../../../shared/discussion/contracts'
import type { CommentEditInput } from '../../../shared/discussion/input'

export function getComment(postPublicId: string, publicId: string) {
  return $fetch<{ comment: FeedbackComment }>(
    `/api/feedback/posts/${postPublicId}/comments/${encodeURIComponent(publicId)}`,
  )
}

export function editComment(postPublicId: string, publicId: string, body: CommentEditInput) {
  return $fetch<{ comment: FeedbackComment }>(
    `/api/feedback/posts/${postPublicId}/comments/${encodeURIComponent(publicId)}`,
    {
      method: 'PATCH',
      body,
      retry: 0,
    },
  )
}
