import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import type { ReviewQueue } from '../../shared/review/private-contracts.ts'
import { needsFollowUpField } from './review-queries.ts'
import {
  cursorCondition,
  defaultPageSize,
  paginateRows,
  type Pagination,
} from '../../../../server/pagination.ts'
import { matchesAnyTag, publicPostFields } from '../posts/queries.ts'
import { feedbackReview, feedbackPost } from '../schema.ts'

export async function listReviewQueue({
  queue = 'awaiting_review',
  tags,
  cursor,
  limit = defaultPageSize,
}: Pagination & { queue?: ReviewQueue; tags?: string[] } = {}) {
  const t = feedbackPost
  const rows = await getDatabase()
    .select({
      ...publicPostFields,
      reviewedAt: feedbackReview.reviewedAt,
      needsFollowUp: needsFollowUpField,
      excerpt: sql<string>`left(${t.description}, 240)`,
    })
    .from(t)
    .innerJoin(user, eq(user.id, t.authorId))
    .leftJoin(feedbackReview, eq(feedbackReview.postId, t.id))
    .where(
      and(
        isNull(t.archivedAt),
        queue === 'awaiting_review' ? isNull(feedbackReview.reviewedAt) : undefined,
        queue === 'reviewed' ? sql`${feedbackReview.reviewedAt} is not null` : undefined,
        queue === 'needs_follow_up' ? needsFollowUpField : undefined,
        matchesAnyTag(tags),
        cursorCondition(t, cursor, 'asc'),
      ),
    )
    .orderBy(asc(t.createdAt), asc(t.id))
    .limit(limit + 1)
  const { items: posts, nextCursor } = paginateRows(rows, limit)
  return { posts, nextCursor }
}
