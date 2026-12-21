import { lockActorCreations } from '../common/creation-limits.ts'
import { isDeepStrictEqual } from 'node:util'
import { requireClassification } from './classification.ts'
import { eq } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { PostEditInput } from '../../shared/posts/input.ts'
import { feedbackPost } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { lockPost } from './workflow.ts'
import { getPost } from './queries.ts'

export async function editPost(actorId: string, postId: string, input: PostEditInput) {
  return getDatabase().transaction(async (transaction) => {
    await lockActorCreations(transaction, actorId)
    const post = await lockPost(transaction, postId)
    if (post.authorId !== actorId) {
      throw new FeedbackWriteError(403, 'Only the author can edit this feedback.')
    }
    const classification =
      input.classification === undefined ? undefined : requireClassification(input.classification)
    const classificationChanged =
      classification !== undefined && !isDeepStrictEqual(post.classification, classification)
    if (
      !classificationChanged &&
      post.title === input.title &&
      post.description === input.description
    ) {
      return { post: (await getPost(postId, actorId, { database: transaction }))! }
    }
    const now = new Date()
    await transaction
      .update(feedbackPost)
      .set({
        ...(classification ? { classification } : {}),
        title: input.title,
        description: input.description,
        editedAt: now,
        updatedAt: now,
      })
      .where(eq(feedbackPost.id, postId))

    const changedFields = (['title', 'description'] as const).filter(
      (field) => post[field] !== input[field],
    )
    await appendEvent(transaction, {
      type: 'post.edited',
      actorId,
      details: {
        postId,
        changedFields: [...changedFields, ...(classificationChanged ? ['classification'] : [])],
      },
    })

    return { post: (await getPost(postId, actorId, { database: transaction }))! }
  })
}
