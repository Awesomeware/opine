import { and, asc, eq, isNull, ne } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import type { CommentType, ContributionType } from '../../shared/discussion/contribution-types.ts'
import {
  cursorCondition,
  defaultPageSize,
  paginateRows,
  type Pagination,
} from '../../../../server/pagination.ts'
import { responseFields } from '../review/outcome.ts'
import { feedbackComment, feedbackOfficialResponse, feedbackPost } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { getComment, listComments } from './comment-queries.ts'

export async function listDiscussion(
  postId: string,
  {
    cursor,
    limit = defaultPageSize,
    type,
    types,
  }: Pagination & {
    type?: CommentType | 'team'
    types?: ContributionType[]
  } = {},
  viewerId?: string,
) {
  return getDatabase().transaction(
    async (db) => {
      const [post] = await db
        .select({ authorId: feedbackPost.authorId, lockedAt: feedbackPost.lockedAt })
        .from(feedbackPost)
        .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
      if (!post) throw new FeedbackWriteError(404, 'Feedback not found.')
      const [ownOpinion] = viewerId
        ? await db
            .select({ id: feedbackComment.id, archivedAt: feedbackComment.archivedAt })
            .from(feedbackComment)
            .innerJoin(user, eq(user.id, feedbackComment.authorId))
            .innerJoin(feedbackPost, eq(feedbackPost.id, feedbackComment.postId))
            .where(
              and(
                eq(feedbackComment.postId, postId),
                eq(feedbackComment.authorId, viewerId),
                ne(feedbackComment.type, 'discussion'),
              ),
            )
        : []
      const isPostAuthor = post.authorId === viewerId
      const participation = {
        canOpine: !!viewerId && !isPostAuthor && !post.lockedAt && !ownOpinion,
        isPostAuthor,
        ownOpinion:
          ownOpinion && !ownOpinion.archivedAt
            ? ((await getComment(postId, ownOpinion.id, viewerId, db)) ?? null)
            : null,
        hasArchivedOpinion: !!ownOpinion?.archivedAt,
      }
      if (type !== 'team') {
        const page = await listComments(postId, { cursor, limit, type, types }, viewerId, db)
        return {
          entries: page.comments.map((comment) => ({ kind: 'comment' as const, comment })),
          nextCursor: page.nextCursor,
          participation,
        }
      }
      const t = feedbackOfficialResponse
      const rows = await db
        .select(responseFields)
        .from(t)
        .innerJoin(user, eq(user.id, t.authorId))
        .innerJoin(feedbackPost, eq(feedbackPost.id, t.postId))
        .where(and(eq(t.postId, postId), isNull(t.archivedAt), cursorCondition(t, cursor, 'asc')))
        .orderBy(asc(t.createdAt), asc(t.id))
        .limit(limit + 1)
      const page = paginateRows(rows, limit)
      return {
        entries: page.items.map((response) => ({ kind: 'response' as const, response })),
        nextCursor: page.nextCursor,
        participation,
      }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}
