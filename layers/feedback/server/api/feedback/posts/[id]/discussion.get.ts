import { feedbackViewer, feedbackParam, feedbackResponse } from '../../../../http.ts'
import { listDiscussion } from '../../../../discussion/feed.ts'
import { parseDiscussionListInput } from '../../../../list-input.ts'

export default defineEventHandler(async (event) => {
  const id = feedbackParam(event, 'id')
  const input = await getValidatedQuery(event, parseDiscussionListInput)

  const access = await feedbackViewer(event)

  return feedbackResponse(event, listDiscussion(id, input, access?.user.id))
})
