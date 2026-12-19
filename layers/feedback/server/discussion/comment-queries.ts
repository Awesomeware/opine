import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import type { CommentType, ContributionType } from '../../shared/discussion/contribution-types.ts'
import {
  cursorCondition,
  defaultPageSize,
  paginateRows,
  type Pagination,
} from '../../../../server/pagination.ts'
import { feedbackComment, feedbackPost } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import type { FeedbackTransaction } from '../common/database.ts'

export function commentFields(viewerId?: string) {
  return {
    id: feedbackComment.id,
    publicId: feedbackComment.publicId,
    postPublicId: feedbackPost.publicId,
    postId: feedbackComment.postId,
    body: feedbackComment.body,
    type: feedbackComment.type,
    createdAt: feedbackComment.createdAt,
    editedAt: feedbackComment.editedAt,
    author: { name: user.name },
    canEdit: viewerId
      ? sql<boolean>`${feedbackComment.authorId} = ${viewerId} and ${feedbackPost.lockedAt} is null`
      : sql<boolean>`false`,
  }
}

export async function getComment(
  postId: string,
  commentId: string,
  viewerId?: string,
  database: Pick<FeedbackTransaction, 'select'> = getDatabase(),
) {
  const [comment] = await database
    .select(commentFields(viewerId))
    .from(feedbackComment)
    .innerJoin(user, eq(user.id, feedbackComment.authorId))
    .innerJoin(feedbackPost, eq(feedbackPost.id, feedbackComment.postId))
    .where(
      and(
        eq(feedbackComment.postId, postId),
        eq(feedbackComment.id, commentId),
        isNull(feedbackPost.archivedAt),
        isNull(feedbackComment.archivedAt),
      ),
    )
    .limit(1)
  return comment
}

export async function listComments(
  postId: string,
  {
    cursor,
    limit = defaultPageSize,
    type,
    types,
  }: Pagination & {
    type?: CommentType
    types?: ContributionType[]
  } = {},
  viewerId?: string,
  database: Pick<FeedbackTransaction, 'select'> = getDatabase(),
) {
  const posts = await database
    .select({ id: feedbackPost.id })
    .from(feedbackPost)
    .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
  if (!posts.length) throw new FeedbackWriteError(404, 'Feedback not found.')
  const rows = await database
    .select(commentFields(viewerId))
    .from(feedbackComment)
    .innerJoin(user, eq(user.id, feedbackComment.authorId))
    .innerJoin(feedbackPost, eq(feedbackPost.id, feedbackComment.postId))
    .where(
      and(
        eq(feedbackComment.postId, postId),
        isNull(feedbackPost.archivedAt),
        isNull(feedbackComment.archivedAt),
        types !== undefined
          ? inArray(feedbackComment.type, types)
          : type
            ? eq(feedbackComment.type, type)
            : ne(feedbackComment.type, 'discussion'),
        cursorCondition(feedbackComment, cursor, 'asc'),
      ),
    )
    .orderBy(asc(feedbackComment.createdAt), asc(feedbackComment.id))
    .limit(limit + 1)
  const { items: comments, nextCursor } = paginateRows(rows, limit)
  return { comments, nextCursor }
}
