import { resolvePostId } from '../../../../resource-ids.ts'
import {
  feedbackViewer,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
} from '../../../../http.ts'
import { getOutcome } from '../../../../review/outcome.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const access = await feedbackViewer(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, getOutcome(id, access?.user.id))
})
