import { and, eq, isNull } from 'drizzle-orm'
import { getDatabase } from '../../../../../../../../server/db/index.ts'
import { feedbackComment, feedbackPost } from '../../../../../schema.ts'
import { feedbackViewer, feedbackResponse, feedbackParam } from '../../../../../common/http.ts'
import { getModerationTarget } from '../../../../../review/moderation-actions.ts'
export default defineEventHandler(async (event) => {
  const id = feedbackParam(event, 'id')
  await feedbackViewer(event, 'community-manager')
  const [comment] = await getDatabase()
    .select({ authorId: feedbackComment.authorId })
    .from(feedbackComment)
    .innerJoin(feedbackPost, eq(feedbackPost.id, feedbackComment.postId))
    .where(
      and(
        eq(feedbackComment.id, id),
        isNull(feedbackComment.archivedAt),
        isNull(feedbackPost.archivedAt),
      ),
    )
  if (!comment) throw createError({ statusCode: 404, statusMessage: 'Contribution unavailable.' })
  return feedbackResponse(event, getModerationTarget(comment.authorId))
})
