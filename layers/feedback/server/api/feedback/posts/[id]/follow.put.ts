import { resolvePostId } from '../../../../common/resource-ids.ts'
import {
  feedbackActor,
  feedbackResourceParam,
  requireFeedbackId,
  feedbackResponse,
  validated,
} from '../../../../common/http.ts'
import { setFollowing } from '../../../../subscriptions/following.ts'
import { validateFollowInput } from '../../../../../shared/subscriptions/input.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const input = validated(validateFollowInput(await readBody(event)))
  const actorId = await feedbackActor(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  return feedbackResponse(event, setFollowing(actorId, id, input.following))
})
