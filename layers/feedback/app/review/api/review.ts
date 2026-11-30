import type { FeedbackPostSummary } from '../../../shared/posts/contracts'
import type { FeedbackReview, ReviewQueue } from '../../../shared/review/private-contracts'

export type ReviewFilters = { tags: string[]; queue: ReviewQueue }
export type ReviewPost = FeedbackPostSummary & { reviewedAt: string | null; needsFollowUp: boolean }

export function getReviewQueue(filters: ReviewFilters, cursor?: string) {
  return $fetch<{ posts: ReviewPost[]; nextCursor: string | null }>('/api/feedback/review', {
    query: { tags: filters.tags.join(',') || undefined, queue: filters.queue, cursor },
  })
}

export function getPostReview(postPublicId: string) {
  return $fetch<FeedbackReview>(`/api/feedback/posts/${postPublicId}/review`)
}

export function updatePostReview(
  postPublicId: string,
  body: { version: number; latestCommentId: string | null; reviewed: boolean },
) {
  return $fetch<FeedbackReview>(`/api/feedback/posts/${postPublicId}/review`, {
    method: 'PUT',
    body,
    retry: 0,
  })
}
