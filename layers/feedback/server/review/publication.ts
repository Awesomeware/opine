import { and, desc, eq, isNull } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { OfficialResponseInput } from '../../shared/review/input.ts'
import { lockPost } from '../posts/workflow.ts'
import { feedbackComment, feedbackOfficialResponse } from '../schema.ts'
import { lockActorCreations, enforceContributionLimit } from '../common/creation-limits.ts'
import { notifyFollowers } from '../subscriptions/notifications.ts'
import { FeedbackWriteError } from '../common/errors.ts'

export async function publishResponse(
  actorId: string,
  postId: string,
  input: OfficialResponseInput,
) {
  return getDatabase().transaction(async (transaction) => {
    await lockActorCreations(transaction, actorId)
    await lockPost(transaction, postId)

    await enforceContributionLimit(transaction, actorId, feedbackOfficialResponse, {
      env: 'FEEDBACK_RESPONSE_MAX',
      fallback: 20,
    })

    const [latest] = await transaction
      .select({ createdAt: feedbackOfficialResponse.createdAt })
      .from(feedbackOfficialResponse)
      .where(
        and(
          eq(feedbackOfficialResponse.postId, postId),
          isNull(feedbackOfficialResponse.archivedAt),
        ),
      )
      .orderBy(desc(feedbackOfficialResponse.createdAt))
      .limit(1)
    const [latestComment] = await transaction
      .select({ createdAt: feedbackComment.createdAt })
      .from(feedbackComment)
      .where(and(eq(feedbackComment.postId, postId), isNull(feedbackComment.archivedAt)))
      .orderBy(desc(feedbackComment.createdAt))
      .limit(1)
    // The post lock orders publication after prior comments, including rounded timestamps.
    const createdAt = new Date(
      Math.max(
        Date.now(),
        (latest?.createdAt.getTime() ?? 0) + 1,
        (latestComment?.createdAt.getTime() ?? 0) + 1,
      ),
    )
    let response: { id: string; publicId: string } | undefined
    for (let attempt = 0; attempt < 5; attempt++) {
      const [created] = await transaction
        .insert(feedbackOfficialResponse)
        .values({
          postId,
          authorId: actorId,
          body: input.body,
          createdAt,
        })
        .onConflictDoNothing({ target: feedbackOfficialResponse.publicId })
        .returning({ publicId: feedbackOfficialResponse.publicId, id: feedbackOfficialResponse.id })
      if (created) {
        response = created
        break
      }
    }
    if (!response) {
      throw new FeedbackWriteError(503, 'Unable to assign a public ID. Please try again.')
    }
    await appendEvent(transaction, {
      type: 'official_response.published',
      actorId,
      details: { postId, responseId: response.id },
    })
    await notifyFollowers(transaction, postId, response.id, createdAt)

    return { id: response.id, publicId: response.publicId }
  })
}
