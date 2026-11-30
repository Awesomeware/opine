import { feedbackParam, feedbackResponse, feedbackViewer } from '../../../../../http.ts'
import { listComments } from '../../../../../discussion/comments.ts'
import { parseCommentListInput } from '../../../../../list-input.ts'

export default defineEventHandler(async (event) => {
  const id = feedbackParam(event, 'id')
  const input = await getValidatedQuery(event, parseCommentListInput)

  const access = await feedbackViewer(event)

  return feedbackResponse(event, listComments(id, input, access?.user.id))
})
