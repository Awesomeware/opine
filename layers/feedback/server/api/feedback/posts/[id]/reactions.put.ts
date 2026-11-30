import { resolvePostId } from '../../../../common/resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  validated,
} from '../../../../common/http.ts'
import { setReaction } from '../../../../discussion/reactions.ts'
import { validateReactionInput } from '../../../../../shared/discussion/input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const input = validated(validateReactionInput(await readBody(event)))
  const actorId = await feedbackActor(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, setReaction(actorId, id, input.kind))
})
