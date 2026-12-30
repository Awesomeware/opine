import { validateAnalyticsInput } from '../../../shared/analytics/input.ts'
import { getFeedbackAnalytics } from '../../analytics/queries.ts'
import { feedbackResponse, validated } from '../../common/http.ts'

export default defineEventHandler(async (event) => {
  const now = new Date()
  const input = await getValidatedQuery(event, (query) =>
    validated(validateAnalyticsInput(query, now)),
  )
  return feedbackResponse(event, getFeedbackAnalytics(input, now))
})
