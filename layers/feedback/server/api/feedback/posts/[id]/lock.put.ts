import { resolvePostId } from '../../../../common/resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
} from '../../../../common/http.ts'
import { setPostLocked } from '../../../../review/moderation.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const input = await readBody(event)
  if (!input || typeof input.locked !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Choose whether to lock the feedback.' })
  }
  const actorId = await feedbackActor(event, 'community-manager')
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, setPostLocked(actorId, id, input.locked))
})
