import { resolvePostId } from '../../../../resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
} from '../../../../http.ts'
import { archivePost } from '../../../../review/moderation.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const actorId = await feedbackActor(event, 'community-manager')
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, archivePost(actorId, id))
})
