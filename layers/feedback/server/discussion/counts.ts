import { and, eq, isNull, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { feedbackComment, feedbackPost, feedbackReaction } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'

/** Select alongside feedbackPost to keep all public counts in the caller's statement snapshot. */
// Table interpolation keeps the outer reference qualified in single-table Drizzle selects.
export function participationCountFields() {
  return {
    opinionCount:
      sql<number>`(select count(*) from ${feedbackComment} where ${feedbackComment.postId} = ${feedbackPost}.id and ${feedbackComment.archivedAt} is null and ${feedbackComment.type} <> 'discussion')`.mapWith(
        Number,
      ),
    discussionCount:
      sql<number>`(select count(*) from ${feedbackComment} where ${feedbackComment.postId} = ${feedbackPost}.id and ${feedbackComment.archivedAt} is null and ${feedbackComment.type} = 'discussion')`.mapWith(
        Number,
      ),
    agreeCount:
      sql<number>`(select count(*) from ${feedbackReaction} where ${feedbackReaction.postId} = ${feedbackPost}.id and ${feedbackReaction.archivedAt} is null and ${feedbackReaction.kind} = 'agree')`.mapWith(
        Number,
      ),
    disagreeCount:
      sql<number>`(select count(*) from ${feedbackReaction} where ${feedbackReaction.postId} = ${feedbackPost}.id and ${feedbackReaction.archivedAt} is null and ${feedbackReaction.kind} = 'disagree')`.mapWith(
        Number,
      ),
  }
}

/** Public participation totals; missing and archived feedback have no public counts. */
export async function getParticipationCounts(postId: string) {
  const [counts] = await getDatabase()
    .select(participationCountFields())
    .from(feedbackPost)
    .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
  if (!counts) throw new FeedbackWriteError(404, 'Feedback not found.')
  return counts
}
