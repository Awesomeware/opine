import type { FeedbackClassification } from './classification.ts'
import type { ParticipationCounts } from '../discussion/contracts.ts'

export type FeedbackPostSummary = ParticipationCounts & {
  classification: FeedbackClassification
  id: string
  publicId: string
  title: string
  excerpt: string
  lockedAt: string | null
  latestResponsePublicId: string | null
  createdAt: string
  author: { name: string }
}
export type FeedbackPost = Omit<FeedbackPostSummary, 'excerpt'> & {
  description: string

  editedAt: string | null
  canEdit: boolean
  updatedAt: string
}
export type FeedbackPage = { posts: FeedbackPostSummary[]; nextCursor: string | null }
