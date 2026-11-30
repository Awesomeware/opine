import { resolvePostId, resolveCommentId } from '../../../../../common/resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  validated,
} from '../../../../../common/http.ts'
import { editComment } from '../../../../../discussion/edit-comment.ts'
import { validateCommentEditInput } from '../../../../../../shared/discussion/input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const commentIdReference = feedbackResourceParam(event, 'commentId')
  const input = validated(validateCommentEditInput(await readBody(event)))
  const actorId = await feedbackActor(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  const commentId = requireFeedbackId(await resolveCommentId(id, commentIdReference))
  return feedbackResponse(event, editComment(actorId, id, commentId, input))
})
