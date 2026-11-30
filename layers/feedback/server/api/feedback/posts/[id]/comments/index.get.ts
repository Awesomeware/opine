import { resolvePostId } from '../../../../../common/resource-ids.ts'
import {
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  feedbackViewer,
} from '../../../../../common/http.ts'
import { listComments } from '../../../../../discussion/comment-queries.ts'
import { parseCommentListInput } from '../../../../../common/list-input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const input = await getValidatedQuery(event, parseCommentListInput)

  const access = await feedbackViewer(event)
  const id = requireFeedbackId(await resolvePostId(idReference))

  return feedbackResponse(event, listComments(id, input, access?.user.id))
})
