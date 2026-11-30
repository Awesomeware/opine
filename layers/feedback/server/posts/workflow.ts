import { and, eq, isNull } from 'drizzle-orm'
import { feedbackPost } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import type { FeedbackTransaction } from '../common/database.ts'

// Shared locks let comment edits proceed together while ordering them against moderation.
export async function requirePost(transaction: FeedbackTransaction, postId: string) {
  const [post] = await transaction
    .select({ id: feedbackPost.id, lockedAt: feedbackPost.lockedAt })
    .from(feedbackPost)
    .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
    .for('share')
  if (!post) throw new FeedbackWriteError(404, 'Feedback not found.')
  requireUnlocked(post)
}

export async function lockPost(transaction: FeedbackTransaction, postId: string) {
  const [post] = await transaction
    .select()
    .from(feedbackPost)
    .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
    .for('no key update')
  if (!post) throw new FeedbackWriteError(404, 'Feedback not found.')
  requireUnlocked(post)
  return post
}

function requireUnlocked(post: { lockedAt: Date | null }) {
  if (post.lockedAt) throw new FeedbackWriteError(423, 'This feedback is locked.')
}
