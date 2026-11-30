import type { FeedbackPostSummary } from '../posts/contracts'

export const reviewLabels = ['needs_action', 'resolved'] as const
export type ReviewLabel = (typeof reviewLabels)[number] | null
export const reviewQueues = ['all', 'unlabelled', 'needs_action', 'resolved'] as const
export type ReviewQueue = (typeof reviewQueues)[number]
export const reviewSorts = ['oldest', 'newest_activity', 'most_comments'] as const
export type ReviewSort = (typeof reviewSorts)[number]
export type FeedbackReview = { label: ReviewLabel; commentsSinceResponse: number | null }

export type ReviewPost = FeedbackPostSummary & FeedbackReview
