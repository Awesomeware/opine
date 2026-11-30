export const reviewQueues = ['awaiting_review', 'reviewed', 'needs_follow_up', 'all'] as const
export type ReviewQueue = (typeof reviewQueues)[number]

export type FeedbackReview = {
  version: number
  reviewedAt: string | null
  reviewedBy: string | null
  needsFollowUp: boolean
  latestCommentId: string | null
}
