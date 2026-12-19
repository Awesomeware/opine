import { and, desc, eq, inArray, ilike, isNull, or, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import { cursorCondition, defaultPageSize, paginateRows } from '../../../../server/pagination.ts'
import type { ListPostsInput } from '../common/list-input.ts'
import { feedbackPostTag, feedbackPost, feedbackOfficialResponse } from '../schema.ts'
import type { FeedbackTransaction } from '../common/database.ts'
import { postTagsField } from './tags.ts'
import { participationCountFields } from '../discussion/counts.ts'

const postSummaryFields = {
  tags: postTagsField,
  classification: feedbackPost.classification,
  lockedAt: feedbackPost.lockedAt,
  id: feedbackPost.id,
  publicId: feedbackPost.publicId,
  title: feedbackPost.title,
  latestResponsePublicId: sql<
    string | null
  >`(select r.public_id from ${feedbackOfficialResponse} r where r.post_id = ${feedbackPost.id} and r.archived_at is null order by r.created_at desc, r.id desc limit 1)`,
  createdAt: feedbackPost.createdAt,
  author: { name: user.name },
}

export const publicPostFields = { ...postSummaryFields, ...participationCountFields() }

export async function getPost(
  id: string,
  viewerId?: string,
  {
    database = getDatabase(),
    includeCountMetadata = true,
  }: { database?: Pick<FeedbackTransaction, 'select'>; includeCountMetadata?: boolean } = {},
) {
  const [post] = await database
    .select({
      ...postSummaryFields,
      ...(includeCountMetadata ? participationCountFields() : {}),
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
export function matchesAnyTag(topics?: string[]) {
  if (!topics?.length) {
    return undefined
  }

  return sql`exists (
    select 1
    from ${feedbackPostTag}
    where ${feedbackPostTag.postId} = ${feedbackPost.id}
      and ${inArray(feedbackPostTag.tagId, topics)}
  )`
}

export async function listPosts({
  q,
  topics,
  intents,
  cursor,
  limit = defaultPageSize,
  includeCountMetadata = true,
}: Partial<ListPostsInput> & { includeCountMetadata?: boolean } = {}) {
  const rows = await getDatabase()
    .select({
      ...postSummaryFields,
      ...(includeCountMetadata ? participationCountFields() : {}),
      excerpt: sql<string>`left(${feedbackPost.description}, 240)`,
    })
    .from(feedbackPost)
    .innerJoin(user, eq(user.id, feedbackPost.authorId))
    .where(
      and(
        isNull(feedbackPost.archivedAt),
        matchesSearch(q),
        matchesAnyTag(topics),
        matchesIntents(intents),
        cursorCondition(feedbackPost, cursor, 'desc'),
      ),
    )
    .orderBy(desc(feedbackPost.createdAt), desc(feedbackPost.id))
    .limit(limit + 1)
  const { items: posts, nextCursor } = paginateRows(rows, limit)
  return { posts, nextCursor }
}

export function matchesIntents(intents?: string[]) {
  return intents?.length
    ? inArray(sql`${feedbackPost.classification}->>'intent'`, intents)
    : undefined
}
export function matchesSearch(q?: string) {
  if (!q) return undefined
  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`
  return or(
    ilike(feedbackPost.title, pattern),
    ilike(feedbackPost.description, pattern),
    sql`exists (
      select 1 from jsonb_each(${feedbackPost.classification}->'details') d
      cross join lateral jsonb_array_elements_text(
        case when jsonb_typeof(d.value) = 'array' then d.value else jsonb_build_array(d.value) end
      ) as contextual(value)
      where contextual.value ilike ${pattern}
    )`,
  )
}
