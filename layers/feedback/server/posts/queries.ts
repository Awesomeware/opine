import { and, desc, eq, inArray, ilike, isNull, or, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import { cursorCondition, defaultPageSize, paginateRows } from '../../../../server/pagination.ts'
import type { ListPostsInput } from '../common/list-input.ts'
import { feedbackPostTag, feedbackPost, feedbackTag, feedbackOfficialResponse } from '../schema.ts'
import type { FeedbackTransaction } from '../common/database.ts'
import { postTagsField } from './tags.ts'

export const publicPostFields = {
  tags: postTagsField,
  lockedAt: feedbackPost.lockedAt,
  id: feedbackPost.id,
  publicId: feedbackPost.publicId,
  title: feedbackPost.title,
  latestResponsePublicId: sql<
    string | null
  >`(select r.public_id from ${feedbackOfficialResponse} r where r.post_id = ${feedbackPost.id} order by r.created_at desc, r.id desc limit 1)`,
  createdAt: feedbackPost.createdAt,
  author: { name: user.name },
}

export async function getPost(
  id: string,
  viewerId?: string,
  database: Pick<FeedbackTransaction, 'select'> = getDatabase(),
) {
  const [post] = await database
    .select({
      ...publicPostFields,
      description: feedbackPost.description,
      desiredImprovement: feedbackPost.desiredImprovement,
      updatedAt: feedbackPost.updatedAt,
      editedAt: feedbackPost.editedAt,
      canEdit: viewerId
        ? sql<boolean>`${feedbackPost.authorId} = ${viewerId} and ${feedbackPost.lockedAt} is null`
        : sql<boolean>`false`,
    })
    .from(feedbackPost)
    .innerJoin(user, eq(user.id, feedbackPost.authorId))
    .where(and(eq(feedbackPost.id, id), isNull(feedbackPost.archivedAt)))
    .limit(1)
  return post
}

/** EXISTS keeps each post unique even when several selected tags match. */
export function matchesAnyTag(tags?: string[]) {
  if (!tags?.length) {
    return undefined
  }

  return sql`exists (
    select 1
    from ${feedbackPostTag}
    inner join ${feedbackTag} on ${feedbackTag.id} = ${feedbackPostTag.tagId}
    where ${feedbackPostTag.postId} = ${feedbackPost.id}
      and ${inArray(sql`lower(${feedbackTag.name})`, tags)}
  )`
}

export async function listPosts({
  q,
  tags,
  cursor,
  limit = defaultPageSize,
}: Partial<ListPostsInput> = {}) {
  // Escape LIKE metacharacters so search terms are literal, including % and _.
  const pattern = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : undefined
  const rows = await getDatabase()
    .select({ ...publicPostFields, excerpt: sql<string>`left(${feedbackPost.description}, 240)` })
    .from(feedbackPost)
    .innerJoin(user, eq(user.id, feedbackPost.authorId))
    .where(
      and(
        isNull(feedbackPost.archivedAt),
        pattern
          ? or(ilike(feedbackPost.title, pattern), ilike(feedbackPost.description, pattern))
          : undefined,
        matchesAnyTag(tags),
        cursorCondition(feedbackPost, cursor, 'desc'),
      ),
    )
    .orderBy(desc(feedbackPost.createdAt), desc(feedbackPost.id))
    .limit(limit + 1)
  const { items: posts, nextCursor } = paginateRows(rows, limit)
  return { posts, nextCursor }
}
