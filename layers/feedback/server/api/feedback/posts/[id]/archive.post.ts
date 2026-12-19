import { validateModerationNote } from '../../../../../shared/review/moderation-input.ts'
import { resolvePostId } from '../../../../common/resource-ids.ts'
import {
  feedbackActor,
  validated,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
} from '../../../../common/http.ts'
import { archivePost } from '../../../../review/moderation.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const { note } = validated(validateModerationNote((await readBody(event)) ?? {}))
  const actorId = await feedbackActor(event, 'community-manager')
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, archivePost(actorId, id, note))
})
