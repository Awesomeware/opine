import { and, count, eq, gte } from 'drizzle-orm'
import { getPostingRestriction } from '../../../../server/participation/restrictions.ts'
import { user } from '../../../auth/server/schema.ts'
import { feedbackComment, feedbackOfficialResponse } from '../schema.ts'
import { FeedbackWriteError } from './errors.ts'
import { positiveInteger } from './config.ts'
import type { FeedbackTransaction } from './database.ts'

// Serialize author writes, creation limits and moderation cleanup; NO KEY UPDATE permits notification fanout.
export async function lockActorCreations(transaction: FeedbackTransaction, actorId: string) {
  const [actor] = await transaction
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, actorId))
    .for('no key update')
  if (!actor) throw new FeedbackWriteError(401, 'Sign in to participate.')
  const { restriction } = await getPostingRestriction(transaction, actorId)
  if (restriction)
    throw new FeedbackWriteError(
      403,
      restriction.kind === 'ban'
        ? 'Your account cannot post on Opine.'
        : `Your account cannot post until ${restriction.expiresAt}.`,
    )
}

export async function enforceContributionLimit(
  transaction: FeedbackTransaction,
  actorId: string,
  table: typeof feedbackComment | typeof feedbackOfficialResponse,
  limit: { env: string; fallback: number },
) {
  const seconds = positiveInteger('FEEDBACK_PARTICIPATION_WINDOW_SECONDS', 60)
  const maximum = positiveInteger(limit.env, limit.fallback)
  const [recent] = await transaction
    .select({ count: count() })
    .from(table)
    .where(
      and(eq(table.authorId, actorId), gte(table.createdAt, new Date(Date.now() - seconds * 1000))),
    )
  if (recent && recent.count >= maximum) {
    throw new FeedbackWriteError(429, 'Please wait before participating again.', seconds)
  }
}
