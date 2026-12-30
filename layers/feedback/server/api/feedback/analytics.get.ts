import { createError } from 'h3'
import { getCommunity } from '../../../../../server/community/config.ts'
import { hasRole } from '../../../../auth/shared/roles.ts'
import { validateAnalyticsInput } from '../../../shared/analytics/input.ts'
import { getFeedbackAnalytics } from '../../analytics/queries.ts'
import { feedbackResponse, feedbackViewer, validated } from '../../common/http.ts'

export default defineEventHandler(async (event) => {
  const now = new Date()
  const input = await getValidatedQuery(event, (query) =>
    validated(validateAnalyticsInput(query, now)),
  )
  if (!getCommunity().statisticsPublic) {
    const access = await feedbackViewer(event)
    if (!access) throw createError({ statusCode: 401, statusMessage: 'Sign in to continue.' })
    if (!hasRole(access.roles, 'community-manager') && !hasRole(access.roles, 'administrator')) {
      throw createError({ statusCode: 403, statusMessage: 'Statistics access is required.' })
    }
  }
  return feedbackResponse(event, getFeedbackAnalytics(input, now))
})
