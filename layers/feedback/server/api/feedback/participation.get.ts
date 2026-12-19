import { getDatabase } from '../../../../../server/db/index.ts'
import { getPostingRestriction } from '../../../../../server/participation/restrictions.ts'
import { feedbackViewer } from '../../common/http.ts'
export default defineEventHandler(async (event) => {
  const access = await feedbackViewer(event)
  return {
    restriction: access
      ? (await getPostingRestriction(getDatabase(), access.user.id)).restriction
      : null,
  }
})
