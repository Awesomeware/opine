import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { appendEvent } from '../../../../server/events/repository.ts'
import type { BulkReviewInput, ReviewInput } from '../../shared/review/private-input.ts'
import type { ReviewLabel } from '../../shared/review/private-contracts.ts'
import type { FeedbackTransaction } from '../common/database.ts'
import { feedbackPost, feedbackReview } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { getReview } from './review-queries.ts'

async function saveLabel(
  transaction: FeedbackTransaction,
  actorId: string,
  postId: string,
  label: ReviewLabel,
) {
  const [current] = await transaction
    .select()
    .from(feedbackReview)
    .where(eq(feedbackReview.postId, postId))
  if ((current?.label ?? null) === label) return false
  await transaction
    .insert(feedbackReview)
    .values({ postId, label })
    .onConflictDoUpdate({ target: feedbackReview.postId, set: { label } })
  await appendEvent(transaction, {
    type: 'feedback_review.updated',
    actorId,
    details: { postId, label },
  })
  return true
}

export async function updateReview(actorId: string, postId: string, input: ReviewInput) {
  return getDatabase().transaction(async (transaction) => {
    const [post] = await transaction
      .select({ id: feedbackPost.id })
      .from(feedbackPost)
      .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
      .for('no key update')
    if (!post) throw new FeedbackWriteError(404, 'Feedback not found.')
    await saveLabel(transaction, actorId, postId, input.label)
    return getReview(postId, transaction)
  })
}

export async function updateReviews(actorId: string, input: BulkReviewInput) {
  return getDatabase().transaction(async (transaction) => {
    // Consistent lock order makes overlapping selections safe; reject the whole request if any post is missing.
    const posts = await transaction
      .select({ id: feedbackPost.id })
      .from(feedbackPost)
      .where(and(inArray(feedbackPost.publicId, input.postIds), isNull(feedbackPost.archivedAt)))
      .orderBy(asc(feedbackPost.id))
      .for('no key update')
    if (posts.length !== input.postIds.length)
      throw new FeedbackWriteError(404, 'Feedback not found.')
    let updated = 0
    for (const post of posts) {
      if (await saveLabel(transaction, actorId, post.id, input.label)) updated++
    }
    return { updated }
  })
}
