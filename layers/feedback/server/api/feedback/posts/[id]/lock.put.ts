import { validateModerationNote } from '../../../../../shared/review/moderation-input.ts'
import { resolvePostId } from '../../../../common/resource-ids.ts'
import {
  feedbackActor,
  validated,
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
  const { note } = validated(validateModerationNote({ note: input.note }))
  const actorId = await feedbackActor(event, 'community-manager')
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, setPostLocked(actorId, id, input.locked, note))
})
