import { feedbackViewer, feedbackResponse } from '../../../../common/http.ts'
import { getModerationTarget } from '../../../../review/moderation-actions.ts'
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id || id.length > 200)
    throw createError({ statusCode: 400, statusMessage: 'Invalid account.' })
  await feedbackViewer(event, 'community-manager')
  return feedbackResponse(event, getModerationTarget(id))
})
