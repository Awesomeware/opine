import { resolvePostId } from '../../../common/resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  validated,
} from '../../../common/http.ts'
import { editPost } from '../../../posts/editing.ts'
import { validatePostEditInput } from '../../../../shared/posts/input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const input = validated(validatePostEditInput(await readBody(event)))
  const actorId = await feedbackActor(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, editPost(actorId, id, input))
})
