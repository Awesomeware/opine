import { randomUUID } from 'node:crypto'
import { and, eq, isNull, inArray, asc, sql } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { appendEvent } from '../../../../server/events/repository.ts'
import { postingRestriction } from '../../../../server/participation/schema.ts'
import { getPostingRestriction } from '../../../../server/participation/restrictions.ts'
import { user, userRole } from '../../../auth/server/schema.ts'
import type {
  ModerationInput,
  ModerationResult,
  ModerationTarget,
} from '../../shared/review/moderation-contracts.ts'
import type { FeedbackTransaction } from '../common/database.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import {
  feedbackPost,
  feedbackComment,
  feedbackReaction,
  feedbackOfficialResponse,
} from '../schema.ts'

export async function getModerationTarget(
  userId: string,
  database: ReturnType<typeof getDatabase> | FeedbackTransaction = getDatabase(),
): Promise<ModerationTarget> {
  const [target] = await database
    .select({ userId: user.id, name: user.name })
    .from(user)
    .where(eq(user.id, userId))
  if (!target) throw new FeedbackWriteError(404, 'Account not found.')
  const roles = await database
    .select({ role: userRole.role })
    .from(userRole)
    .where(eq(userRole.userId, userId))
  return {
    ...target,
    protected: roles.length > 0,
    ...(await getPostingRestriction(database, userId)),
  }
}

export async function moderateAccount(
  actorId: string,
  input: ModerationInput,
): Promise<ModerationResult> {
  return getDatabase().transaction(async (transaction) => {
    // All participation writes and privileged-role grants take this same account lock first.
    const [account] = await transaction
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, input.targetUserId))
      .for('no key update')
    if (!account) throw new FeedbackWriteError(404, 'Account not found.')
    const target = await getModerationTarget(input.targetUserId, transaction)
    if (target.version !== input.expectedVersion)
      throw new FeedbackWriteError(
        409,
        'Account state changed. Refresh and choose the action again.',
      )
    if (input.action !== 'delete' && target.protected)
      throw new FeedbackWriteError(
        403,
        'Community managers and administrators cannot be restricted.',
      )
    const interventionId = randomUUID()
    const now = new Date()
    const details = {
      interventionId,
      targetUserId: input.targetUserId,
      ...(input.note ? { note: input.note } : {}),
      ...(input.postId ? { postId: input.postId } : {}),
    }
    let deletedCommentId: string | null = null
    const hidden = { posts: 0, comments: 0, reactions: 0, responses: 0 }
    const affectedPostIds = new Set(input.postId ? [input.postId] : [])
    if (input.action === 'ban' && input.hideAll) {
      const affected = await transaction.execute<{ id: string }>(sql`
        select id from ${feedbackPost} where author_id = ${input.targetUserId}
        union select post_id from ${feedbackComment} where author_id = ${input.targetUserId}
        union select post_id from ${feedbackOfficialResponse} where author_id = ${input.targetUserId}
        union select post_id from ${feedbackReaction} where user_id = ${input.targetUserId}
      `)
      for (const row of affected.rows) affectedPostIds.add(row.id)
    }
    // One deterministic post-lock order across intersecting cleanups and source contexts.
    const lockedPosts = affectedPostIds.size
      ? await transaction
          .select()
          .from(feedbackPost)
          .where(inArray(feedbackPost.id, [...affectedPostIds]))
          .orderBy(asc(feedbackPost.id))
          .for('no key update')
      : []
    if (input.postId && !lockedPosts.some((post) => post.id === input.postId && !post.archivedAt))
      throw new FeedbackWriteError(404, 'Feedback not found.')
    if (input.commentId) {
      const [comment] = await transaction
        .select()
        .from(feedbackComment)
        .where(
          and(eq(feedbackComment.id, input.commentId), eq(feedbackComment.postId, input.postId!)),
        )
        .for('update')
      if (!comment || comment.archivedAt)
        throw new FeedbackWriteError(
          409,
          'Contribution is no longer available. Refresh before moderating.',
        )
      if (comment.authorId !== input.targetUserId)
        throw new FeedbackWriteError(400, 'Contribution does not belong to this account.')
      await transaction
        .update(feedbackComment)
        .set({ archivedAt: now })
        .where(eq(feedbackComment.id, comment.id))
      await appendEvent(transaction, {
        type: 'comment.archived',
        actorId,
        details: { ...details, commentId: comment.id },
      })
      deletedCommentId = comment.id
      hidden.comments++
    }
    const from = target.restriction?.kind ?? null
    let kind = from
    let expiresAt = target.restriction?.expiresAt ? new Date(target.restriction.expiresAt) : null
    let eventType:
      | 'user.timed_out'
      | 'user.timeout_changed'
      | 'user.timeout_removed'
      | 'user.banned'
      | 'user.unbanned'
      | null = null
    if (input.action === 'timeout') {
      if (from === 'ban')
        throw new FeedbackWriteError(409, 'Unban this account before applying a timeout.')
      kind = 'timeout'
      expiresAt = new Date(now.getTime() + input.days! * 86400000)
      eventType = from === 'timeout' ? 'user.timeout_changed' : 'user.timed_out'
    } else if (input.action === 'ban' && from !== 'ban') {
      kind = 'ban'
      expiresAt = null
      eventType = 'user.banned'
    } else if (input.action === 'unban' || input.action === 'remove-timeout') {
      const expected = input.action === 'unban' ? 'ban' : 'timeout'
      if (from !== expected)
        throw new FeedbackWriteError(
          409,
          'The restriction changed. Refresh and choose the action again.',
        )
      kind = null
      expiresAt = null
      eventType = input.action === 'unban' ? 'user.unbanned' : 'user.timeout_removed'
    }
    if (eventType) {
      await transaction
        .insert(postingRestriction)
        .values({ userId: input.targetUserId, kind, expiresAt, version: target.version + 1 })
        .onConflictDoUpdate({
          target: postingRestriction.userId,
          set: { kind, expiresAt, version: target.version + 1 },
        })
      await appendEvent(transaction, {
        type: eventType,
        actorId,
        details: { ...details, from, to: kind, expiresAt: expiresAt?.toISOString() ?? null },
      })
    }
    if (input.action === 'ban' && input.hideAll) {
      // Account lock excludes every write by this author until archival commits.
      // Existing post locks serialize cleanup with edits and publication by other authors.
      const ownPosts = lockedPosts.filter((post) => post.authorId === input.targetUserId)
      const posts = ownPosts.length
        ? await transaction
            .update(feedbackPost)
            .set({ archivedAt: now })
            .where(
              and(
                inArray(
                  feedbackPost.id,
                  ownPosts.map((p) => p.id),
                ),
                isNull(feedbackPost.archivedAt),
              ),
            )
            .returning({ id: feedbackPost.id })
        : []
      for (const post of posts)
        await appendEvent(transaction, {
          type: 'post.archived',
          actorId,
          details: { ...details, postId: post.id },
        })
      hidden.posts = posts.length
      const comments = await transaction
        .update(feedbackComment)
        .set({ archivedAt: now })
        .where(
          and(eq(feedbackComment.authorId, input.targetUserId), isNull(feedbackComment.archivedAt)),
        )
        .returning({ id: feedbackComment.id, postId: feedbackComment.postId })
      for (const comment of comments)
        await appendEvent(transaction, {
          type: 'comment.archived',
          actorId,
          details: { ...details, postId: comment.postId, commentId: comment.id },
        })
      hidden.comments += comments.length
      const reactions = await transaction
        .update(feedbackReaction)
        .set({ archivedAt: now })
        .where(
          and(eq(feedbackReaction.userId, input.targetUserId), isNull(feedbackReaction.archivedAt)),
        )
        .returning({ postId: feedbackReaction.postId })
      for (const reaction of reactions)
        await appendEvent(transaction, {
          type: 'reaction.archived',
          actorId,
          details: { ...details, postId: reaction.postId },
        })
      hidden.reactions = reactions.length
      const responses = await transaction
        .update(feedbackOfficialResponse)
        .set({ archivedAt: now })
        .where(
          and(
            eq(feedbackOfficialResponse.authorId, input.targetUserId),
            isNull(feedbackOfficialResponse.archivedAt),
          ),
        )
        .returning({ id: feedbackOfficialResponse.id, postId: feedbackOfficialResponse.postId })
      for (const response of responses)
        await appendEvent(transaction, {
          type: 'official_response.archived',
          actorId,
          details: { ...details, postId: response.postId, responseId: response.id },
        })
      hidden.responses = responses.length
      if (Object.values(hidden).some(Boolean))
        await appendEvent(transaction, {
          type: 'user.contributions_hidden',
          actorId,
          details: { ...details, hidden },
        })
    }
    return {
      target: await getModerationTarget(input.targetUserId, transaction),
      deletedCommentId,
      hidden,
    }
  })
}
