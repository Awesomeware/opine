import { lockActorCreations } from '../common/creation-limits.ts'
import { isDeepStrictEqual } from 'node:util'
import { validateClassificationAssignment } from './classification.ts'
import { eq } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { PostEditInput } from '../../shared/posts/input.ts'
import { feedbackPost } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { lockPost } from './workflow.ts'
import { getPost } from './queries.ts'
import { replacePostTags } from './tags.ts'

export async function editPost(actorId: string, postId: string, input: PostEditInput) {
  return getDatabase().transaction(async (transaction) => {
    await lockActorCreations(transaction, actorId)
    const post = await lockPost(transaction, postId)
    if (post.authorId !== actorId) {
      throw new FeedbackWriteError(403, 'Only the author can edit this feedback.')
    }
    if (input.classification)
      await validateClassificationAssignment(transaction, input.classification, post.classification)
    const classificationChanged =
      input.classification !== undefined &&
      !isDeepStrictEqual(post.classification, input.classification)
    if (
      !classificationChanged &&
      post.title === input.title &&
      post.description === input.description &&
      post.desiredImprovement === input.desiredImprovement
    ) {
      return { post: (await getPost(postId, actorId, { database: transaction }))! }
    }
    if (classificationChanged) {
      await replacePostTags(
        transaction,
        postId,
        [input.classification!.primaryTopicId, ...input.classification!.relatedTopicIds],
        [post.classification.primaryTopicId, ...post.classification.relatedTopicIds],
      )
    }
    const now = new Date()
    await transaction
      .update(feedbackPost)
      .set({
        ...(input.classification ? { classification: input.classification } : {}),
        title: input.title,
        description: input.description,
        desiredImprovement: input.desiredImprovement,
        editedAt: now,
        updatedAt: now,
      })
      .where(eq(feedbackPost.id, postId))

    const changedFields = (['title', 'description', 'desiredImprovement'] as const).filter(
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
