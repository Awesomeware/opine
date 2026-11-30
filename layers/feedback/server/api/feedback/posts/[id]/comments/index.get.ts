import { resolvePostId } from '../../../../../resource-ids.ts'
import {
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  feedbackViewer,
} from '../../../../../http.ts'
import { listComments } from '../../../../../discussion/comments.ts'
import { parseCommentListInput } from '../../../../../list-input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const input = await getValidatedQuery(event, parseCommentListInput)

  const access = await feedbackViewer(event)
  const id = requireFeedbackId(await resolvePostId(idReference))

  return feedbackResponse(event, listComments(id, input, access?.user.id))
})
