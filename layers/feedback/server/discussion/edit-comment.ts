import { and, eq } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { CommentEditInput } from '../../shared/discussion/input.ts'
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
    if (comment.version !== input.version) {
      throw new FeedbackWriteError(
        409,
        'This comment has changed. Review the latest version before saving.',
      )
    }
    const type = input.type ?? comment.type
    if (comment.body === input.body && comment.type === type) {
      return { id: comment.id, version: comment.version }
    }
    const [updated] = await transaction
      .update(feedbackComment)
      .set({
        body: input.body,
        type,
        version: comment.version + 1,
        editedAt: new Date(),
      })
      .where(and(where, eq(feedbackComment.version, input.version)))
      .returning({ id: feedbackComment.id, version: feedbackComment.version })
    if (!updated) throw new FeedbackWriteError(409, 'This comment has changed.')

    const changedFields = [
      ...(comment.body !== input.body ? ['body'] : []),
      ...(comment.type !== type ? ['type'] : []),
    ]
    await appendEvent(transaction, {
      type: 'comment.edited',
      actorId,
      details: { postId, commentId, version: updated.version, changedFields },
    })
    return updated
  })
}
