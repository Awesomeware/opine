import { resolvePostId } from '../../../../../common/resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  validated,
} from '../../../../../common/http.ts'
import { createComment } from '../../../../../discussion/create-comment.ts'
import { validateCommentInput } from '../../../../../../shared/discussion/input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const body: unknown = await readBody(event)
  const input = validated(validateCommentInput(body))
  const actorId = await feedbackActor(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  const comment = await feedbackResponse(event, createComment(actorId, id, input))
  setResponseStatus(event, 201)
  return comment
})
