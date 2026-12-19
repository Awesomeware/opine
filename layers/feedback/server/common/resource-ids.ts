import { and, eq, isNull } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { feedbackComment, feedbackOfficialResponse, feedbackPost } from '../schema.ts'

// Public IDs are exact, case-sensitive keys; use cases receive the resolved internal UUID.
export async function resolvePostId(publicId: string) {
  const [post] = await getDatabase()
    .select({ id: feedbackPost.id })
    .from(feedbackPost)
    .where(and(eq(feedbackPost.publicId, publicId), isNull(feedbackPost.archivedAt)))
    .limit(1)
  return post?.id
}

export async function resolveCommentId(postId: string, publicId: string) {
  const [comment] = await getDatabase()
    .select({ id: feedbackComment.id })
    .from(feedbackComment)
    .where(
      and(
        eq(feedbackComment.publicId, publicId),
        eq(feedbackComment.postId, postId),
        isNull(feedbackComment.archivedAt),
      ),
    )
    .limit(1)
  return comment?.id
}

export async function resolveResponseId(postId: string, publicId: string) {
  const [response] = await getDatabase()
    .select({ id: feedbackOfficialResponse.id })
    .from(feedbackOfficialResponse)
    .where(
      and(
        eq(feedbackOfficialResponse.publicId, publicId),
        eq(feedbackOfficialResponse.postId, postId),
        isNull(feedbackOfficialResponse.archivedAt),
      ),
    )
    .limit(1)
  return response?.id
}
