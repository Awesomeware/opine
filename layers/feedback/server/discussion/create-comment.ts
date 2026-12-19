import { and, eq, ne, sql } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { CommentInput } from '../../shared/discussion/input.ts'
import { lockPost } from '../posts/workflow.ts'
import { feedbackComment, feedbackOfficialResponse } from '../schema.ts'
import { lockActorCreations, enforceContributionLimit } from '../common/creation-limits.ts'
import { getComment } from './comment-queries.ts'
import { FeedbackWriteError } from '../common/errors.ts'

export async function createComment(actorId: string, postId: string, input: CommentInput) {
  return getDatabase().transaction(async (transaction) => {
    await lockActorCreations(transaction, actorId)
    const post = await lockPost(transaction, postId)
    if (input.type !== 'discussion') {
      if (post.authorId === actorId) {
        throw new FeedbackWriteError(
          403,
          'Post authors can join Discussion but cannot add an opinion.',
        )
      }
      const [existing] = await transaction
        .select({ id: feedbackComment.id, archivedAt: feedbackComment.archivedAt })
        .from(feedbackComment)
        .where(
          and(
            eq(feedbackComment.postId, postId),
            eq(feedbackComment.authorId, actorId),
            ne(feedbackComment.type, 'discussion'),
          ),
        )
      if (existing) {
        throw new FeedbackWriteError(
          409,
          existing.archivedAt
            ? 'Your opinion was deleted by a moderator. You can still join Discussion unless restricted.'
            : 'You already have an opinion on this feedback. Edit your opinion instead.',
        )
      }
    }

    await enforceContributionLimit(transaction, actorId, feedbackComment, {
      env: 'FEEDBACK_COMMENT_MAX',
      fallback: 10,
    })

    let comment: { id: string; publicId: string } | undefined
    for (let attempt = 0; attempt < 5; attempt++) {
      const [created] = await transaction
        .insert(feedbackComment)
        .values({
          postId,
          authorId: actorId,
          body: input.body,
          type: input.type,
          // Keep newly created comments after earlier comments and official responses.
          createdAt: sql`greatest(
            clock_timestamp(),
            (select max(created_at) + interval '1 millisecond'
             from ${feedbackComment} where post_id = ${postId}::uuid),
            (select max(created_at) + interval '1 millisecond'
             from ${feedbackOfficialResponse} where post_id = ${postId}::uuid)
          )`,
        })
        .onConflictDoNothing({ target: feedbackComment.publicId })
        .returning({
          publicId: feedbackComment.publicId,
          id: feedbackComment.id,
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
      details: { postId, commentId: comment.id },
    })
    return { ...comment, comment: (await getComment(postId, comment.id, actorId, transaction))! }
  })
}
