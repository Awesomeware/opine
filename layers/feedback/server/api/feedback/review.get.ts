import { feedbackViewer, feedbackResponse } from '../../common/http.ts'
import { listReviewQueue } from '../../review/queue.ts'
import { parseReviewInput } from '../../common/list-input.ts'

export default defineEventHandler(async (event) => {
  const input = await getValidatedQuery(event, parseReviewInput)

  await feedbackViewer(event, 'community-manager')

  return feedbackResponse(event, listReviewQueue(input))
})
