import { resolvePostId } from '../../../../common/resource-ids.ts'
import {
  feedbackViewer,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
} from '../../../../common/http.ts'
import { getReview } from '../../../../review/review-queries.ts'

export default defineEventHandler(async (event) => {
  const reference = feedbackResourceParam(event, 'id')
  await feedbackViewer(event, 'community-manager')
  const id = requireFeedbackId(await resolvePostId(reference))
  return feedbackResponse(event, getReview(id))
})
