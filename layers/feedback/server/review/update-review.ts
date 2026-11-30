import { and, eq, isNull } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { appendEvent } from '../../../../server/events/repository.ts'
import type { ReviewInput } from '../../shared/review/private-input.ts'
import { feedbackPost, feedbackReview } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { checkReviewVersion } from './guards.ts'
import { latestMemberComment } from './review-queries.ts'

export async function updateReview(actorId: string, postId: string, input: ReviewInput) {
  return getDatabase().transaction(async (transaction) => {
    // Also orders this checkpoint against comments, responses and moderation. Locked posts can be reviewed.
    const [post] = await transaction
      .select({ id: feedbackPost.id })
      .from(feedbackPost)
      .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
      .for('no key update')
    if (!post) throw new FeedbackWriteError(404, 'Feedback not found.')
    const [review] = await transaction
      .select()
      .from(feedbackReview)
      .where(eq(feedbackReview.postId, postId))
    checkReviewVersion(review?.version ?? 1, input.version)
    const latest = await latestMemberComment(transaction, postId)
    if ((latest?.id ?? null) !== input.latestCommentId) {
      throw new FeedbackWriteError(409, 'New comments have arrived. Review them before saving.')
    }
    const alreadyHandled = input.reviewed
      ? review?.reviewedAt != null &&
        (!latest || latest.createdAt.getTime() <= (review.handledThrough?.getTime() ?? 0))
      : review?.reviewedAt == null
    if (alreadyHandled) {
      return {
        version: review?.version ?? 1,
        reviewedAt: review?.reviewedAt ?? null,
        reviewedBy: review?.reviewedBy ?? null,
        needsFollowUp: false,
        latestCommentId: latest?.id ?? null,
      }
    }
    const now = new Date()
    const change = {
      version: input.version + 1,
      reviewedAt: input.reviewed ? now : null,
      reviewedBy: input.reviewed ? actorId : null,
      handledThrough: input.reviewed ? (latest?.createdAt ?? now) : null,
    }
    await transaction
      .insert(feedbackReview)
      .values({ postId, ...change })
      .onConflictDoUpdate({ target: feedbackReview.postId, set: change })
    await appendEvent(transaction, {
      type: 'feedback_review.updated',
      actorId,
      details: { postId, reviewed: input.reviewed },
    })
    return {
      version: change.version,
      reviewedAt: change.reviewedAt,
      reviewedBy: change.reviewedBy,
      needsFollowUp: false,
      latestCommentId: latest?.id ?? null,
    }
  })
}
