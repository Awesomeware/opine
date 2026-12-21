import { eq } from 'drizzle-orm'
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
  const [primary] = await transaction
    .select()
    .from(feedbackTag)
    .where(eq(feedbackTag.id, classification.primaryTopicId))
    .for('share')
  if (!primary || (!primary.isActive && primary.id !== previous?.primaryTopicId)) {
    throw new FeedbackWriteError(
      400,
      'Choose an active topic. An existing unavailable topic may be kept or replaced.',
    )
  }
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
