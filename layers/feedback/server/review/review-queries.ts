import { and, eq, isNull, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { userRole } from '../../../auth/server/schema.ts'
import {
  feedbackComment,
  feedbackOfficialResponse,
  feedbackPost,
  feedbackReview,
} from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import type { FeedbackTransaction } from '../common/database.ts'

// NULL distinguishes posts with no official response from those with no subsequent comments.
export const commentsSinceResponseField = sql<number | null>`(
  select case when max(r.created_at) is null then null else (
    select count(*)::integer from ${feedbackComment} c
    where c.post_id = ${feedbackPost.id} and c.archived_at is null and c.created_at > max(r.created_at)
      and not exists (select 1 from ${userRole} ur where ur.user_id = c.author_id and ur.role = 'community-manager')
  ) end from ${feedbackOfficialResponse} r where r.post_id = ${feedbackPost.id} and r.archived_at is null
)`

export async function getReview(
  postId: string,
  database: Pick<FeedbackTransaction, 'select'> = getDatabase(),
) {
  const [review] = await database
    .select({ label: feedbackReview.label, commentsSinceResponse: commentsSinceResponseField })
    .from(feedbackPost)
    .leftJoin(feedbackReview, eq(feedbackReview.postId, feedbackPost.id))
    .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
  if (!review) throw new FeedbackWriteError(404, 'Feedback not found.')
  return review
}
