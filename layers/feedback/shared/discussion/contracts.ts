import type { CommentType } from './contribution-types.ts'
import type { OfficialResponse } from '../review/contracts.ts'

export type ParticipationCounts = {
  opinionCount: number
  discussionCount: number
  agreeCount: number
  disagreeCount: number
}

export type ReactionKind = 'agree' | 'disagree'
export type FeedbackReactions = { agree: number; disagree: number; mine: ReactionKind | null }
export type FeedbackComment = {
  id: string
  publicId: string
  postId: string
  postPublicId: string
  body: string
  type: CommentType
  author: { name: string }
  createdAt: string
  editedAt: string | null
  canEdit: boolean
}

export type DiscussionEntry =
  | { kind: 'comment'; comment: FeedbackComment }
  | { kind: 'response'; response: OfficialResponse }
export type FeedbackDiscussionPage = {
  entries: DiscussionEntry[]
  nextCursor: string | null
  participation: {
    canOpine: boolean
    isPostAuthor: boolean
    ownOpinion: FeedbackComment | null
    hasArchivedOpinion: boolean
  }
}
