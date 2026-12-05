import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { FeedbackClassification } from '../shared/posts/classification.ts'
import { getDatabase } from '../../../server/db/index.ts'
import { feedbackTag, feedbackPost, feedbackPostTag } from '../server/schema.ts'

function assertTestDatabase() {
  assert.ok(
    process.env.OPINE_TEST_DATABASE_URL,
    'Feedback fixtures require an isolated test database.',
  )
  assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
}

export async function createTag(options: Partial<typeof feedbackTag.$inferInsert> = {}) {
  assertTestDatabase()
  const id = randomUUID()
  const [tag] = await getDatabase()
    .insert(feedbackTag)
    .values({
      id,
      name: `Topic ${id.slice(0, 8)}`,
      group: 'experience',
      description: 'Test topic',
      templateKey: 'none',
      templateVersion: 1,
      ...options,
    })
    .returning()
  return tag!
}

export function classification(
  overrides: Partial<FeedbackClassification> = {},
): FeedbackClassification {
  return {
    primaryTopicId: '10000000-0000-4000-8000-000000000014',
    relatedTopicIds: [],
    intent: 'experience',
    templateKey: 'none',
    templateVersion: 1,
    details: {},
    ...overrides,
  }
}

export async function createFeedbackPost(
  options: Pick<typeof feedbackPost.$inferInsert, 'authorId'> &
    Partial<typeof feedbackPost.$inferInsert> & { tagIds?: string[] },
) {
  assertTestDatabase()
  const { tagIds = [], ...postInput } = options
  const [primary] = tagIds.length
    ? await getDatabase().select().from(feedbackTag).where(eq(feedbackTag.id, tagIds[0]!))
    : []
  const selected =
    postInput.classification ??
    classification(
      primary
        ? {
            primaryTopicId: primary.id,
            relatedTopicIds: tagIds.slice(1),
            templateKey: primary.templateKey,
            templateVersion: primary.templateVersion,
          }
        : {},
    )
  const [post] = await getDatabase()
    .insert(feedbackPost)
    .values({
      classification: selected,
      title: 'Make combat feedback clearer',
      description: 'I cannot tell when a hit connects during combat.',
      ...postInput,
    })
    .returning()
  await getDatabase()
    .insert(feedbackPostTag)
    .values(
      [selected.primaryTopicId, ...selected.relatedTopicIds].map((tagId) => ({
        postId: post!.id,
        tagId,
      })),
    )
  return post!
}
