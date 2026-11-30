import { resolvePostId, resolveResponseId } from '../../../../../common/resource-ids.ts'
import {
  feedbackViewer,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
} from '../../../../../common/http.ts'
import { getOfficialResponse } from '../../../../../review/outcome.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const responseIdReference = feedbackResourceParam(event, 'responseId')
  await feedbackViewer(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  const responseId = requireFeedbackId(await resolveResponseId(id, responseIdReference))
  const response = await feedbackResponse(event, getOfficialResponse(id, responseId))
  if (!response)
    throw createError({ statusCode: 404, statusMessage: 'Official response not found.' })
  return { response }
})
