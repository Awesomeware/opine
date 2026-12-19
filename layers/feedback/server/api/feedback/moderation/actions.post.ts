import { feedbackActor, feedbackResponse, validated } from '../../../common/http.ts'
import { validateModerationInput } from '../../../../shared/review/moderation-input.ts'
import { moderateAccount } from '../../../review/moderation-actions.ts'
export default defineEventHandler(async (event) => {
  const input = validated(validateModerationInput(await readBody(event)))
  const actorId = await feedbackActor(event, 'community-manager')
  return feedbackResponse(event, moderateAccount(actorId, input))
})
