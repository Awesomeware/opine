import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { userRole } from '../../../auth/server/schema.ts'
import { feedbackComment, feedbackPost, feedbackReview } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import type { FeedbackTransaction } from '../common/database.ts'

export const needsFollowUpField = sql<boolean>`${feedbackReview.reviewedAt} is not null and exists (
  select 1 from ${feedbackComment} c where c.post_id = ${feedbackPost.id}
  and c.created_at > ${feedbackReview.handledThrough}
  and not exists (select 1 from ${userRole} ur where ur.user_id = c.author_id and ur.role = 'community-manager')
)`

export async function latestMemberComment(transaction: FeedbackTransaction, postId: string) {
  const [comment] = await transaction
    .select({ id: feedbackComment.id, createdAt: feedbackComment.createdAt })
    .from(feedbackComment)
    .where(
      and(
        eq(feedbackComment.postId, postId),
        sql`not exists (
      select 1 from ${userRole} ur where ur.user_id = ${feedbackComment.authorId} and ur.role = 'community-manager'
    )`,
      ),
    )
    .orderBy(desc(feedbackComment.createdAt), desc(feedbackComment.id))
    .limit(1)
  return comment
}

export async function getReview(postId: string) {
  return getDatabase().transaction(
    async (transaction) => {
      const [post] = await transaction
        .select({
          version: sql<number>`coalesce(${feedbackReview.version}, 1)`,
          reviewedAt: feedbackReview.reviewedAt,
          reviewedBy: feedbackReview.reviewedBy,
          needsFollowUp: needsFollowUpField,
        })
        .from(feedbackPost)
        .leftJoin(feedbackReview, eq(feedbackReview.postId, feedbackPost.id))
        .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
      if (!post) throw new FeedbackWriteError(404, 'Feedback not found.')
      const latest = await latestMemberComment(transaction, postId)
      return { ...post, latestCommentId: latest?.id ?? null }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}
