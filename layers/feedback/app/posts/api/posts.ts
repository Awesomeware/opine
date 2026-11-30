import type { FeedbackPost } from '../../../shared/posts/contracts'
import type { PostInput } from '../../../shared/posts/input'
import type { PostEditInput } from '../../../shared/posts/input'

export function getPost(publicId: string) {
  return $fetch<{ post: FeedbackPost }>(`/api/feedback/posts/${encodeURIComponent(publicId)}`)
}

export function createPost(body: PostInput) {
  return $fetch<{ id: string; publicId: string }>('/api/feedback/posts', {
    method: 'POST',
    body,
    retry: 0,
  })
}

export function editPost(publicId: string, body: PostEditInput) {
  return $fetch<{ post: FeedbackPost }>(`/api/feedback/posts/${publicId}`, {
    method: 'PATCH',
    body,
    retry: 0,
  })
}
