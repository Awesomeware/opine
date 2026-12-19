import { and, asc, desc, eq, gt, isNull } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import {
  cursorCondition,
  paginateRows,
  parsePaginationInput,
  type Pagination,
} from '../../../../server/pagination.ts'
import { user } from '../../../auth/server/schema.ts'
import {
  feedbackComment,
  feedbackOfficialResponse,
  feedbackPost,
  feedbackReaction,
} from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'

export function parseInspectionInput(query: unknown): InspectionInput & {
  showDeleted: boolean
  kind: 'comments' | 'responses' | 'reactions'
  limit: number
} {
  if (
    !query ||
    typeof query !== 'object' ||
    Array.isArray(query) ||
    Object.keys(query).some((key) => !['showDeleted', 'kind', 'cursor', 'limit'].includes(key))
  )
    throw new Error('Invalid inspection filters.')
  const { showDeleted, kind = 'comments', cursor, limit } = query as Record<string, unknown>
  if (showDeleted !== undefined && showDeleted !== 'true' && showDeleted !== 'false')
    throw new Error('Invalid deleted filter.')
  if (kind !== 'comments' && kind !== 'responses' && kind !== 'reactions')
    throw new Error('Invalid content kind.')
  const pagination = parsePaginationInput({
    ...(limit === undefined ? {} : { limit }),
    ...(cursor === undefined || kind === 'reactions' ? {} : { cursor }),
  })
  if (
    kind === 'reactions' &&
    cursor !== undefined &&
    (typeof cursor !== 'string' || cursor.length > 128 || !/^[A-Za-z0-9_-]+$/.test(cursor))
  )
    throw new Error('Invalid reaction cursor.')
  return {
    ...pagination,
    kind,
    showDeleted: showDeleted === 'true',
    reactionCursor: kind === 'reactions' ? (cursor as string | undefined) : undefined,
  }
}

type InspectionInput = Pagination & {
  showDeleted?: boolean
  kind?: 'comments' | 'responses' | 'reactions'
  reactionCursor?: string
}
const postFields = {
  id: feedbackPost.id,
  publicId: feedbackPost.publicId,
  title: feedbackPost.title,
  createdAt: feedbackPost.createdAt,
  archivedAt: feedbackPost.archivedAt,
  author: { name: user.name },
}

/** Private inspection only: routes must require CM access before calling these readers. */
export async function listInspectionPosts({
  showDeleted = false,
  cursor,
  limit = 20,
}: InspectionInput = {}) {
  const rows = await getDatabase()
    .select(postFields)
    .from(feedbackPost)
    .innerJoin(user, eq(user.id, feedbackPost.authorId))
    .where(
      and(
        showDeleted ? undefined : isNull(feedbackPost.archivedAt),
        cursorCondition(feedbackPost, cursor, 'desc'),
      ),
    )
    .orderBy(desc(feedbackPost.createdAt), desc(feedbackPost.id))
    .limit(limit + 1)
  const page = paginateRows(rows, limit)
  return { posts: page.items, nextCursor: page.nextCursor }
}

export async function inspectPost(
  publicId: string,
  {
    showDeleted = false,
    kind = 'comments',
    cursor,
    reactionCursor,
    limit = 20,
  }: InspectionInput = {},
) {
  return getDatabase().transaction(
    async (db) => {
      const [post] = await db
        .select({
          ...postFields,
          description: feedbackPost.description,
          desiredImprovement: feedbackPost.desiredImprovement,
        })
        .from(feedbackPost)
        .innerJoin(user, eq(user.id, feedbackPost.authorId))
        .where(
          and(
            eq(feedbackPost.publicId, publicId),
            showDeleted ? undefined : isNull(feedbackPost.archivedAt),
          ),
        )
        .limit(1)
      if (!post) throw new FeedbackWriteError(404, 'Feedback not found.')
      if (kind === 'reactions') {
        const t = feedbackReaction
        const rows = await db
          .select({
            id: t.userId,
            kind: t.kind,
            author: { name: user.name },
            createdAt: t.createdAt,
            archivedAt: t.archivedAt,
          })
          .from(t)
          .innerJoin(user, eq(user.id, t.userId))
          .where(
            and(
              eq(t.postId, post.id),
              showDeleted ? undefined : isNull(t.archivedAt),
              reactionCursor ? gt(t.userId, reactionCursor) : undefined,
            ),
          )
          .orderBy(asc(t.userId))
          .limit(limit + 1)
        const entries = rows.slice(0, limit)
        return { post, entries, nextCursor: rows.length > limit ? entries.at(-1)!.id : null }
      }
      if (kind === 'responses') {
        const t = feedbackOfficialResponse
        const rows = await db
          .select({
            id: t.id,
            publicId: t.publicId,
            body: t.body,
            author: { name: user.name },
            createdAt: t.createdAt,
            archivedAt: t.archivedAt,
          })
          .from(t)
          .innerJoin(user, eq(user.id, t.authorId))
          .where(
            and(
              eq(t.postId, post.id),
              showDeleted ? undefined : isNull(t.archivedAt),
              cursorCondition(t, cursor, 'asc'),
            ),
          )
          .orderBy(asc(t.createdAt), asc(t.id))
          .limit(limit + 1)
        const page = paginateRows(rows, limit)
        return { post, entries: page.items, nextCursor: page.nextCursor }
      }
      const t = feedbackComment
      const rows = await db
        .select({
          id: t.id,
          publicId: t.publicId,
          body: t.body,
          type: t.type,
          author: { name: user.name },
          createdAt: t.createdAt,
          archivedAt: t.archivedAt,
        })
        .from(t)
        .innerJoin(user, eq(user.id, t.authorId))
        .where(
          and(
            eq(t.postId, post.id),
            showDeleted ? undefined : isNull(t.archivedAt),
            cursorCondition(t, cursor, 'asc'),
          ),
        )
        .orderBy(asc(t.createdAt), asc(t.id))
        .limit(limit + 1)
      const page = paginateRows(rows, limit)
      return { post, entries: page.items, nextCursor: page.nextCursor }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}
