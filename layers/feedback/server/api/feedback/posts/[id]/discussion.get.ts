import { resolvePostId } from '../../../../resource-ids.ts'
import {
  feedbackViewer,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
} from '../../../../http.ts'
import { listDiscussion } from '../../../../discussion/feed.ts'
import { parseDiscussionListInput } from '../../../../list-input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const input = await getValidatedQuery(event, parseDiscussionListInput)

  const access = await feedbackViewer(event)
  const id = requireFeedbackId(await resolvePostId(idReference))

  return feedbackResponse(event, listDiscussion(id, input, access?.user.id))
})
