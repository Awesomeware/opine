import { resolvePostId } from '../../../common/resource-ids.ts'
import { feedbackResourceParam, requireFeedbackId, feedbackViewer } from '../../../common/http.ts'
import { getPost } from '../../../posts/queries.ts'

export default defineEventHandler(async (event) => {
  const idReference = feedbackResourceParam(event, 'id')
  const access = await feedbackViewer(event)
  const id = requireFeedbackId(await resolvePostId(idReference))
  const post = await getPost(id, access?.user.id)
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Feedback not found.' })
  return { post }
})
