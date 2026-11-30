import { and, eq, isNull } from 'drizzle-orm'
import { getDatabase } from '../../../server/db/index.ts'
import { isUuid } from '../shared/input.ts'
import { feedbackComment, feedbackOfficialResponse, feedbackPost } from './schema.ts'

// Internal UUIDs remain valid for existing links. Public IDs are exact, case-sensitive keys.
export async function resolvePostId(reference: string) {
  if (isUuid(reference)) return reference

  const [post] = await getDatabase()
    .select({ id: feedbackPost.id })
    .from(feedbackPost)
    .where(and(eq(feedbackPost.publicId, reference), isNull(feedbackPost.archivedAt)))
    .limit(1)
  return post?.id
}

export async function resolveCommentId(postId: string, reference: string) {
  if (isUuid(reference)) return reference

  const [comment] = await getDatabase()
    .select({ id: feedbackComment.id })
    .from(feedbackComment)
    .where(and(eq(feedbackComment.publicId, reference), eq(feedbackComment.postId, postId)))
    .limit(1)
  return comment?.id
}

export async function resolveResponseId(postId: string, reference: string) {
  if (isUuid(reference)) return reference

  const [response] = await getDatabase()
    .select({ id: feedbackOfficialResponse.id })
    .from(feedbackOfficialResponse)
    .where(
      and(
        eq(feedbackOfficialResponse.publicId, reference),
        eq(feedbackOfficialResponse.postId, postId),
      ),
    )
    .limit(1)
  return response?.id
}
