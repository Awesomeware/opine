import { resolvePostId } from '../../../../../common/resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  validated,
} from '../../../../../common/http.ts'
import { publishResponse } from '../../../../../review/publication.ts'
import { validateOfficialResponseInput } from '../../../../../../shared/review/input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const input = validated(validateOfficialResponseInput(await readBody(event)))
  const actorId = await feedbackActor(event, 'community-manager')
  const id = requireFeedbackId(await resolvePostId(idReference))
  const response = await feedbackResponse(event, publishResponse(actorId, id, input))
  setResponseStatus(event, 201)
  return response
})
