import type {
  FeedbackReview,
  ReviewPost,
  ReviewLabel,
  ReviewQueue,
  ReviewSort,
} from '../../../shared/review/private-contracts'

export type ReviewFilters = {
  topics: string[]
  intents: string[]
  q: string
  queue: ReviewQueue
  sort: ReviewSort
}
export type { ReviewPost } from '../../../shared/review/private-contracts'

export function getReviewQueue(filters: ReviewFilters, cursor?: string) {
  return $fetch<{ posts: ReviewPost[]; nextCursor: string | null }>('/api/feedback/review', {
    query: {
      topics: filters.topics.join(',') || undefined,
      intents: filters.intents.join(',') || undefined,
      q: filters.q.trim() || undefined,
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
