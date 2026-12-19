import { lockActorCreations } from '../common/creation-limits.ts'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { ReactionKind } from '../../shared/discussion/contracts.ts'
import { lockPost } from '../posts/workflow.ts'
import { feedbackPost, feedbackReaction } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { participationCountFields } from './counts.ts'

export async function setReaction(actorId: string, postId: string, kind: ReactionKind | null) {
  return getDatabase().transaction(async (transaction) => {
    await lockActorCreations(transaction, actorId)
    await lockPost(transaction, postId)
    const [previous] = await transaction
      .select({ kind: feedbackReaction.kind, archivedAt: feedbackReaction.archivedAt })
      .from(feedbackReaction)
      .where(and(eq(feedbackReaction.postId, postId), eq(feedbackReaction.userId, actorId)))
    const from = previous?.archivedAt ? null : (previous?.kind ?? null)
    if (from === kind) return { id: postId }

    if (kind === null) {
      await transaction
        .delete(feedbackReaction)
        .where(and(eq(feedbackReaction.postId, postId), eq(feedbackReaction.userId, actorId)))
    } else {
      await transaction
        .insert(feedbackReaction)
        .values({ postId, userId: actorId, kind })
        .onConflictDoUpdate({
          target: [feedbackReaction.postId, feedbackReaction.userId],
          set: { kind, archivedAt: null, updatedAt: new Date() },
        })
    }

    await appendEvent(transaction, {
      type: 'reaction.changed',
      actorId,
      details: { postId, from, to: kind },
    })
    return { id: postId }
  })
}

export async function getReactions(postId: string, viewerId?: string) {
  const { agreeCount, disagreeCount } = participationCountFields()
  // Counts and the viewer's choice must describe the same committed state.
  const [reactions] = await getDatabase()
    .select({
      agree: agreeCount,
      disagree: disagreeCount,
      mine: viewerId
        ? sql<ReactionKind | null>`(select ${feedbackReaction.kind} from ${feedbackReaction} where ${feedbackReaction.postId} = ${feedbackPost}.id and ${feedbackReaction.userId} = ${viewerId} and ${feedbackReaction.archivedAt} is null)`
        : sql<null>`null`,
    })
    .from(feedbackPost)
    .where(and(eq(feedbackPost.id, postId), isNull(feedbackPost.archivedAt)))
  if (!reactions) throw new FeedbackWriteError(404, 'Feedback not found.')
  return reactions
}
