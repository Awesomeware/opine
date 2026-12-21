import assert from 'node:assert/strict'
import type { FeedbackClassification } from '../shared/posts/classification.ts'
import { getDatabase } from '../../../server/db/index.ts'
import { feedbackPost } from '../server/schema.ts'

function assertTestDatabase() {
  assert.ok(
    process.env.OPINE_TEST_DATABASE_URL,
    'Feedback fixtures require an isolated test database.',
  )
  assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
}

export function classification(
  overrides: Partial<FeedbackClassification> = {},
): FeedbackClassification {
  return {
    gameId: 'eqlegends',
    topicId: 'general',
    intent: 'experience',
    details: {},
    ...overrides,
  }
}

export async function createFeedbackPost(
  options: Pick<typeof feedbackPost.$inferInsert, 'authorId'> &
    Partial<typeof feedbackPost.$inferInsert>,
) {
  assertTestDatabase()
  const [post] = await getDatabase()
    .insert(feedbackPost)
    .values({
      classification: classification(),
      title: 'Make combat feedback clearer',
      description: 'I cannot tell when a hit connects during combat.',
      ...options,
    })
    .returning()
  return post!
}
