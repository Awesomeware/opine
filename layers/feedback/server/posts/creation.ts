import { validateClassificationAssignment } from './classification.ts'
import { and, desc, eq, gte } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { PostInput } from '../../shared/posts/input.ts'
import { feedbackPost } from '../schema.ts'
import { lockActorCreations } from '../common/creation-limits.ts'
import { followPost } from '../subscriptions/following.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { positiveInteger } from '../common/config.ts'
import type { FeedbackTransaction } from '../common/database.ts'
import { replacePostTags } from './tags.ts'

// The caller supplies an authenticated internal user ID and validated input.
export async function createPost(authorId: string, input: PostInput) {
  return getDatabase().transaction(async (transaction) => {
    await lockActorCreations(transaction, authorId)

    await enforcePostLimit(transaction, authorId)

    const { classification, ...postInput } = input
    if (!classification) throw new FeedbackWriteError(400, 'Choose a primary topic and intent.')
    await validateClassificationAssignment(transaction, classification)
    const createdAt = new Date()
    let post: { id: string; publicId: string } | undefined
    for (let attempt = 0; attempt < 5; attempt++) {
      const [created] = await transaction
        .insert(feedbackPost)
        .values({ ...postInput, classification, authorId, createdAt, updatedAt: createdAt })
        .onConflictDoNothing({ target: feedbackPost.publicId })
        .returning({ publicId: feedbackPost.publicId, id: feedbackPost.id })
      if (created) {
        post = created
        break
      }
    }
    if (!post) {
      throw new FeedbackWriteError(503, 'Unable to assign a public ID. Please try again.')
    }

    await replacePostTags(transaction, post.id, [
      classification.primaryTopicId,
      ...classification.relatedTopicIds,
    ])
    await appendEvent(transaction, {
      type: 'post.created',
      actorId: authorId,
      details: { postId: post.id },
    })
    await followPost(transaction, post.id, authorId)

    return post
  })
}

async function enforcePostLimit(transaction: FeedbackTransaction, authorId: string) {
  const windowSeconds = positiveInteger('FEEDBACK_POST_WINDOW_SECONDS', 60)
  const [recent] = await transaction
    .select({ createdAt: feedbackPost.createdAt })
    .from(feedbackPost)
    .where(
      and(
        eq(feedbackPost.authorId, authorId),
        gte(feedbackPost.createdAt, new Date(Date.now() - windowSeconds * 1000)),
      ),
    )
    .orderBy(desc(feedbackPost.createdAt))
    .limit(1)
  if (recent) {
    const remainingSeconds = Math.max(
      1,
      Math.ceil((recent.createdAt.getTime() + windowSeconds * 1000 - Date.now()) / 1000),
    )
    throw new FeedbackWriteError(
      429,
      'Please wait before submitting more feedback.',
      remainingSeconds,
    )
  }
}
