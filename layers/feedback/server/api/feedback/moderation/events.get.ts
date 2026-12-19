import { feedbackViewer } from '../../../common/http.ts'
import { parseModerationQuery, listModerationEvents } from '../../../review/moderation-queries.ts'
export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, parseModerationQuery)
  await feedbackViewer(event, 'community-manager')
  return listModerationEvents(query)
})
