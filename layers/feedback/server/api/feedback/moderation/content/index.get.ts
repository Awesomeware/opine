import { feedbackViewer, feedbackResponse } from '../../../../common/http.ts'
import { listInspectionPosts, parseInspectionInput } from '../../../../review/inspection.ts'

export default defineEventHandler(async (event) => {
  const input = await getValidatedQuery(event, parseInspectionInput)
  if (input.kind !== 'comments')
    throw createError({ statusCode: 400, statusMessage: 'Invalid content kind.' })
  await feedbackViewer(event, 'community-manager')
  return feedbackResponse(event, listInspectionPosts(input))
})
