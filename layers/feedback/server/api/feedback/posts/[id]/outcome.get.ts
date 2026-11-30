import { resolvePostId } from '../../../../common/resource-ids.ts'
import {
  feedbackViewer,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
} from '../../../../common/http.ts'
import { getOutcome } from '../../../../review/outcome.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const access = await feedbackViewer(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, getOutcome(id, access?.user.id))
})
