import { resolvePostId } from '../../../../common/resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  validated,
} from '../../../../common/http.ts'
import { validateReviewInput } from '../../../../../shared/review/private-input.ts'
import { updateReview } from '../../../../review/update-review.ts'

export default defineEventHandler(async (event) => {
  const reference = feedbackResourceParam(event, 'id')
  const input = validated(validateReviewInput(await readBody(event)))
  const actorId = await feedbackActor(event, 'community-manager')
  const id = requireFeedbackId(await resolvePostId(reference))
  return feedbackResponse(event, updateReview(actorId, id, input))
})
