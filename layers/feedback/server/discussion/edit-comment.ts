import { and, eq } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { CommentEditInput } from '../../shared/discussion/input.ts'
import { getComment } from './comment-queries.ts'
import { requirePost } from '../posts/workflow.ts'
import { feedbackComment } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'

export async function editComment(
  actorId: string,
  postId: string,
  commentId: string,
  input: CommentEditInput,
) {
  const where = and(eq(feedbackComment.postId, postId), eq(feedbackComment.id, commentId))
  return getDatabase().transaction(async (transaction) => {
    await requirePost(transaction, postId)

    const [comment] = await transaction.select().from(feedbackComment).where(where).for('update')
    if (!comment) throw new FeedbackWriteError(404, 'Comment not found.')
    if (comment.authorId !== actorId) {
      throw new FeedbackWriteError(403, 'Only the author can edit this comment.')
    }
    const type = input.type ?? comment.type
    if ((comment.type === 'discussion') !== (type === 'discussion')) {
      throw new FeedbackWriteError(
        400,
        'Opinions and Discussion comments cannot be converted into each other.',
      )
    }
    if (comment.body === input.body && comment.type === type) {
      return { comment: (await getComment(postId, commentId, actorId, transaction))! }
    }
    await transaction
      .update(feedbackComment)
      .set({
        body: input.body,
        type,
        editedAt: new Date(),
      })
      .where(where)

    const changedFields = [
      ...(comment.body !== input.body ? ['body'] : []),
      ...(comment.type !== type ? ['type'] : []),
    ]
    await appendEvent(transaction, {
      type: 'comment.edited',
      actorId,
      details: { postId, commentId, changedFields },
    })
    return { comment: (await getComment(postId, commentId, actorId, transaction))! }
  })
}
