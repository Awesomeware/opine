import type { FeedbackClassification } from './classification.ts'
import type { ParticipationCounts } from '../discussion/contracts.ts'

export type FeedbackTag = {
  id: string
  name: string
  icon: string | null
  isActive: boolean
  description: string
  group: string
  templateKey: string
  templateVersion: number
  version: number
}
export type FeedbackPostSummary = ParticipationCounts & {
  tags: FeedbackTag[]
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
  desiredImprovement: string | null
  editedAt: string | null
  canEdit: boolean
  updatedAt: string
}
export type FeedbackPage = { posts: FeedbackPostSummary[]; nextCursor: string | null }
