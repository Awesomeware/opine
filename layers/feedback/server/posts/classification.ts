import { asc, inArray } from 'drizzle-orm'
import type { FeedbackClassification } from '../../shared/posts/classification.ts'
import type { FeedbackTransaction } from '../common/database.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { feedbackTag } from '../schema.ts'

// Catalog share locks serialize assignments with administrator changes.
export async function validateClassificationAssignment(
  transaction: FeedbackTransaction,
  classification: FeedbackClassification,
  previous?: FeedbackClassification,
) {
  const ids = [classification.primaryTopicId, ...classification.relatedTopicIds]
  const topics = await transaction
    .select()
    .from(feedbackTag)
    .where(inArray(feedbackTag.id, ids))
    .orderBy(asc(feedbackTag.id))
    .for('share')
  const previousIds = previous ? [previous.primaryTopicId, ...previous.relatedTopicIds] : []
  if (
    topics.length !== ids.length ||
    topics.some(
      (topic) =>
        !topic.isActive &&
        (!previousIds.includes(topic.id) ||
          (topic.id === classification.primaryTopicId && topic.id !== previous?.primaryTopicId)),
    )
  ) {
    throw new FeedbackWriteError(
      400,
      'Choose active topics. Existing unavailable assignments may be kept or removed.',
    )
  }
  const primary = topics.find((topic) => topic.id === classification.primaryTopicId)!
  const expected = previous?.primaryTopicId === classification.primaryTopicId ? previous : primary
  if (
    classification.templateKey !== expected.templateKey ||
    classification.templateVersion !== expected.templateVersion
  ) {
    const error = new FeedbackWriteError(
      409,
      'This topic’s details have changed. Refresh topics and review your draft before saving.',
    )
    error.code = 'topic_template_changed'
    throw error
  }
}
