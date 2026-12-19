import { feedbackViewer, feedbackResponse, feedbackResourceParam } from '../../../../common/http.ts'
import { inspectPost, parseInspectionInput } from '../../../../review/inspection.ts'

export default defineEventHandler(async (event) => {
  const publicId = feedbackResourceParam(event, 'id')
  const input = await getValidatedQuery(event, parseInspectionInput)
  await feedbackViewer(event, 'community-manager')
  return feedbackResponse(event, inspectPost(publicId, input))
})
