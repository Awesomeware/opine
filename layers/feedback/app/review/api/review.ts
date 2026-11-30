import type { FeedbackPostSummary } from '../../../shared/posts/contracts'
import type {
  FeedbackReview,
  ReviewLabel,
  ReviewQueue,
  ReviewSort,
} from '../../../shared/review/private-contracts'

export type ReviewFilters = { tags: string[]; queue: ReviewQueue; sort: ReviewSort }
export type ReviewPost = FeedbackPostSummary & FeedbackReview

export function getReviewQueue(filters: ReviewFilters, cursor?: string) {
  return $fetch<{ posts: ReviewPost[]; nextCursor: string | null }>('/api/feedback/review', {
    query: {
      tags: filters.tags.join(',') || undefined,
      queue: filters.queue,
      sort: filters.sort,
      cursor,
    },
  })
}

export function getPostReview(postPublicId: string) {
  return $fetch<FeedbackReview>(`/api/feedback/posts/${postPublicId}/review`)
}

export function updatePostReview(postPublicId: string, label: ReviewLabel | null) {
  return $fetch<FeedbackReview>(`/api/feedback/posts/${postPublicId}/review`, {
    method: 'PUT',
    body: { label },
    retry: 0,
  })
}

export function updateReviewLabels(postIds: string[], label: ReviewLabel | null) {
  return $fetch<{ updated: number }>('/api/feedback/review', {
    method: 'PUT',
    body: { postIds, label },
    retry: 0,
  })
}
