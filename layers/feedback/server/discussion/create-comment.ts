import { sql } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { CommentInput } from '../../shared/discussion/input.ts'
import { lockPost } from '../posts/workflow.ts'
import { feedbackComment, feedbackOfficialResponse, feedbackReview } from '../schema.ts'
import { lockActorCreations, enforceContributionLimit } from '../common/creation-limits.ts'
import { FeedbackWriteError } from '../common/errors.ts'

export async function createComment(actorId: string, postId: string, input: CommentInput) {
  return getDatabase().transaction(async (transaction) => {
    await lockActorCreations(transaction, actorId)
    await lockPost(transaction, postId)

    await enforceContributionLimit(transaction, actorId, feedbackComment, {
      env: 'FEEDBACK_COMMENT_MAX',
      fallback: 10,
    })

    let comment: { id: string; publicId: string; version: number } | undefined
    for (let attempt = 0; attempt < 5; attempt++) {
      const [created] = await transaction
        .insert(feedbackComment)
        .values({
          postId,
          authorId: actorId,
          body: input.body,
          type: input.type,
          // Serialize comments and advance their timestamps so every new comment changes the review checkpoint.
          createdAt: sql`greatest(
            clock_timestamp(),
            (select max(created_at) + interval '1 millisecond'
             from ${feedbackComment} where post_id = ${postId}::uuid),
            (select max(created_at) + interval '1 millisecond'
             from ${feedbackOfficialResponse} where post_id = ${postId}::uuid),
            (select handled_through + interval '1 millisecond'
             from ${feedbackReview} where post_id = ${postId}::uuid)
          )`,
        })
        .onConflictDoNothing({ target: feedbackComment.publicId })
        .returning({
          publicId: feedbackComment.publicId,
          id: feedbackComment.id,
          version: feedbackComment.version,
        })
      if (created) {
        comment = created
        break
      }
    }
    if (!comment) {
      throw new FeedbackWriteError(503, 'Unable to assign a public ID. Please try again.')
    }

    await appendEvent(transaction, {
      type: 'comment.created',
      actorId,
      details: { postId, commentId: comment.id, version: comment.version },
    })
    return comment
  })
}
