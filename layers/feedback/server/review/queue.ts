import { and, asc, desc, eq, gt, isNull, lt, or, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import type { ReviewQueue, ReviewSort } from '../../shared/review/private-contracts.ts'
import { commentsSinceResponseField } from './review-queries.ts'
import { defaultPageSize } from '../../../../server/pagination.ts'
import {
  matchesGame,
  matchesTopics,
  matchesSearch,
  matchesIntents,
  publicPostFields,
} from '../posts/queries.ts'
import {
  feedbackComment,
  feedbackOfficialResponse,
  feedbackReview,
  feedbackPost,
} from '../schema.ts'
import type { ReviewCursor } from './queue-cursor.ts'

const latestActivityField = sql<string>`greatest(${feedbackPost.updatedAt},
  (select max(c.created_at) from ${feedbackComment} c where c.post_id = ${feedbackPost.id} and c.archived_at is null),
  (select max(r.created_at) from ${feedbackOfficialResponse} r where r.post_id = ${feedbackPost.id} and r.archived_at is null))`

export async function listReviewQueue({
  queue = 'all',
  sort = 'oldest',
  topics,
  intents,
  q,
  cursor,
  limit = defaultPageSize,
}: {
  queue?: ReviewQueue
  sort?: ReviewSort
  topics?: string[]
  intents?: string[]
  q?: string
  cursor?: ReviewCursor
  limit?: number
} = {}) {
  let sortField = sql`${feedbackPost.createdAt}`
  if (sort === 'most_comments') sortField = commentsSinceResponseField
  if (sort === 'newest_activity') sortField = latestActivityField

  // Value + UUID keysets keep ties stable. NULL means no official response and sorts after known counts.
  let afterCursor
  if (cursor?.value === null) {
    afterCursor = and(isNull(sortField), gt(feedbackPost.id, cursor.id))
  } else if (cursor) {
    const nextValue = sort === 'oldest' ? gt(sortField, cursor.value) : lt(sortField, cursor.value)
    afterCursor = or(
      nextValue,
      and(eq(sortField, cursor.value), gt(feedbackPost.id, cursor.id)),
      sort === 'most_comments' ? isNull(sortField) : undefined,
    )
  }
  let labelFilter
  if (queue === 'unlabelled') labelFilter = isNull(feedbackReview.label)
  else if (queue !== 'all') labelFilter = eq(feedbackReview.label, queue)

  const rows = await getDatabase()
    .select({
      ...publicPostFields,
      label: feedbackReview.label,
      commentsSinceResponse: commentsSinceResponseField,
      sortValue: sql<string | number | null>`${sortField}`,
      excerpt: sql<string>`left(${feedbackPost.description}, 240)`,
    })
    .from(feedbackPost)
    .innerJoin(user, eq(user.id, feedbackPost.authorId))
    .leftJoin(feedbackReview, eq(feedbackReview.postId, feedbackPost.id))
    .where(
      and(
        isNull(feedbackPost.archivedAt),
        matchesGame(),
        labelFilter,
        matchesTopics(topics),
        matchesIntents(intents),
        matchesSearch(q),
        afterCursor,
      ),
    )
    .orderBy(
      sort === 'oldest' ? asc(sortField) : sql`${desc(sortField)} nulls last`,
      asc(feedbackPost.id),
    )
    .limit(limit + 1)
  const items = rows.slice(0, limit)
  const last = items.at(-1)
  const value = last?.sortValue
  const nextCursor =
    rows.length > limit && last
      ? Buffer.from(
          JSON.stringify({
            sort,
            id: last.id,
            value: sort === 'most_comments' ? value : new Date(String(value)).toISOString(),
          }),
        ).toString('base64url')
      : null
  const posts = items.map((row) => {
    const { sortValue: _sortValue, ...post } = row
    return post
  })
  return { posts, nextCursor }
}
