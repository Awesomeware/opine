import { feedbackViewer, feedbackResponse } from '../../http.ts'
import { listReviewQueue } from '../../review/queue.ts'
import { parseReviewInput } from '../../list-input.ts'

export default defineEventHandler(async (event) => {
  const input = await getValidatedQuery(event, parseReviewInput)

  await feedbackViewer(event, 'community-manager')

  return feedbackResponse(event, listReviewQueue(input))
})
