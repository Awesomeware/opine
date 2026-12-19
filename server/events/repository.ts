import type { ReviewLabel } from '../../layers/feedback/shared/review/private-contracts.ts'
import type { PrivilegedRole } from '../../layers/auth/shared/roles.ts'
import type { getDatabase } from '../db/index.ts'
import { eventLog } from './schema.ts'

type Transaction = Parameters<Parameters<ReturnType<typeof getDatabase>['transaction']>[0]>[0]
type ModerationDetails = {
  interventionId?: string
  targetUserId?: string
  note?: string
  postId?: string
  commentId?: string
  responseId?: string
  from?: string | null
  to?: string | null
  expiresAt?: string | null
  hidden?: { posts: number; comments: number; reactions: number; responses: number }
}
type PostDetails = { postId: string; note?: string; interventionId?: string; targetUserId?: string }
type CommentDetails = PostDetails & { commentId: string }
type Reaction = 'agree' | 'disagree' | null

type EventDetails = {
  'comment.archived': ModerationDetails
  'reaction.archived': ModerationDetails
  'official_response.archived': ModerationDetails
  'user.timed_out': ModerationDetails
  'user.timeout_changed': ModerationDetails
  'user.timeout_removed': ModerationDetails
  'user.banned': ModerationDetails
  'user.unbanned': ModerationDetails
  'user.contributions_hidden': ModerationDetails
  'post.created': PostDetails
  'post.edited': PostDetails & { changedFields: string[] }
  'post.locked': PostDetails
  'post.unlocked': PostDetails
  'post.archived': PostDetails
  'comment.created': CommentDetails
  'comment.edited': CommentDetails & { changedFields: string[] }
  'feedback_review.updated': PostDetails & { label: ReviewLabel }
  'official_response.published': PostDetails & { responseId: string }
  'reaction.changed': PostDetails & { from: Reaction; to: Reaction }
  'post.followed': PostDetails
  'post.unfollowed': PostDetails
  'tag.created': { tagId: string; version: number }
  'tag.updated': { tagId: string; version: number; changedFields: string[] }
  'role.granted': { userId: string; role: PrivilegedRole }
  'role.revoked': { userId: string; role: PrivilegedRole }
}

type ApplicationEvent = {
  [Type in keyof EventDetails]: {
    type: Type
    actorId: string | null
    details: EventDetails[Type]
  }
}[keyof EventDetails]

// The caller owns the transaction, so the action and its record commit together.
// Deliberately accepts metadata only: event records are not content edit history.
export async function appendEvent(transaction: Transaction, event: ApplicationEvent) {
  await transaction.insert(eventLog).values({
    eventType: event.type,
    actorId: event.actorId,
    details: event.details,
    targetUserId: 'targetUserId' in event.details ? event.details.targetUserId : null,
  })
}
