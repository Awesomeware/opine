import { feedbackActor, feedbackResponse, validated } from '../../common/http.ts'
import { validateBulkReviewInput } from '../../../shared/review/private-input.ts'
import { updateReviews } from '../../review/update-review.ts'

export default defineEventHandler(async (event) => {
  const input = validated(validateBulkReviewInput(await readBody(event)))
  const actorId = await feedbackActor(event, 'community-manager')
  return feedbackResponse(event, updateReviews(actorId, input))
})
