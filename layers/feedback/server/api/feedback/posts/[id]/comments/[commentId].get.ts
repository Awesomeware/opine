import { resolvePostId, resolveCommentId } from '../../../../../common/resource-ids.ts'
import {
  feedbackResourceParam,
  requireFeedbackId,
  feedbackViewer,
} from '../../../../../common/http.ts'
import { getComment } from '../../../../../discussion/comment-queries.ts'

export default defineEventHandler(async (event) => {
  const commentIdReference = feedbackResourceParam(event, 'commentId')
  const idReference = feedbackResourceParam(event, 'id')
  const access = await feedbackViewer(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  const commentId = requireFeedbackId(await resolveCommentId(id, commentIdReference))
  const comment = await getComment(id, commentId, access?.user.id)
  if (!comment) throw createError({ statusCode: 404, statusMessage: 'Comment not found.' })
  return { comment }
})
