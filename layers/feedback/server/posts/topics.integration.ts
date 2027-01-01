import { listReviewQueue } from '../review/queue.ts'
import { eq } from 'drizzle-orm'
import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { eventLog } from '../../../../server/events/schema.ts'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { classification } from '../../tests/fixtures.ts'
import { selectedGame, topics } from '../../shared/games/index.ts'
import { feedbackPost } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { createPost } from './creation.ts'
import { editPost } from './editing.ts'
import { getPost, listPosts } from './queries.ts'

assert.ok(process.env.OPINE_TEST_DATABASE_URL)
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
after(closeDatabase)
afterEach(async () => {
  await getDatabase().delete(feedbackPost)
  await getDatabase().delete(eventLog)
  await getDatabase().delete(user)
})
const status = (code: number) => (error: unknown) =>
  error instanceof FeedbackWriteError && error.statusCode === code
const content = { title: 'Topic feedback', description: 'Feedback body' }

test('every bundled topic accepts its declared details without a database catalog', async () => {
  for (const topic of topics) {
    const member = await createMember({ seed: `topic:${topic.id}:author` })
    const details = Object.fromEntries(
      topic.fields.map((field) => [
        field.key,
        field.kind === 'choice'
          ? field.options[0]!
          : field.kind === 'names'
            ? ['Example']
            : 'Example',
      ]),
    )
    const selected = classification({ topicId: topic.id, details })
    const created = await createPost(member.user.id, { ...content, classification: selected })
    const stored = await getPost(created.id)
    assert.deepEqual(stored!.classification, selected)
    assert.equal('tags' in stored!, false)
  }
})

test('classification edits preserve omitted values and enforce ownership without catalog state', async () => {
  const member = await createMember({ seed: 'topics:classification-edits-preserve-omitted:member' })
  const other = await createMember({ seed: 'topics:classification-edits-preserve-omitted:other' })
  const selected = classification({ topicId: 'abilities', details: { names: ['Thrash'] } })
  const post = await createPost(member.user.id, { ...content, classification: selected })
  assert.equal(
    (await editPost(member.user.id, post.id, { ...content, classification: selected })).post
      .editedAt,
    null,
  )
  await editPost(member.user.id, post.id, { ...content, title: 'Updated' })
  assert.deepEqual((await getPost(post.id))!.classification, selected)
  await assert.rejects(
    editPost(other.user.id, post.id, { ...content, classification: classification() }),
    status(403),
  )
  const replacement = classification({
    topicId: 'items',
    details: { names: ['Sword'], classes: 'Warrior' },
  })
  const edited = await editPost(member.user.id, post.id, {
    ...content,
    classification: replacement,
  })
  assert.deepEqual(edited.post.classification, replacement)
  assert.ok(edited.post.editedAt)
  assert.equal((await listPosts({ topics: ['abilities'] })).posts.length, 0)
  assert.deepEqual(
    (await listPosts({ topics: ['items'] })).posts.map((row) => row.id),
    [post.id],
  )
  const event = (
    await getDatabase().select().from(eventLog).where(eq(eventLog.eventType, 'post.edited'))
  ).at(-1)!
  assert.ok(JSON.stringify(event.details).includes('classification'))
  assert.ok(!JSON.stringify(event.details).includes('Sword'))
})

test('direct create and edit calls reject unsupported games, topics and contextual fields atomically', async () => {
  const member = await createMember({ seed: 'topics:direct-create-and-edit:member' })
  for (const selected of [
    classification({ gameId: 'another-game' }),
    classification({ topicId: 'unknown' }),
    classification({ topicId: 'items', details: { rank: 'Hidden' } }),
  ]) {
    await assert.rejects(
      createPost(member.user.id, { ...content, classification: selected }),
      status(400),
    )
  }
  assert.equal((await getDatabase().select().from(feedbackPost)).length, 0)
  assert.equal((await getDatabase().select().from(eventLog)).length, 0)
  const post = await createPost(member.user.id, { ...content, classification: classification() })
  const before = await getPost(post.id)
  await assert.rejects(
    editPost(member.user.id, post.id, {
      ...content,
      title: 'Rejected',
      classification: classification({ gameId: 'another-game' }),
    }),
    status(400),
  )
  assert.deepEqual(await getPost(post.id), before)
})

test('context search and topic/intent filters combine before pagination for public and manager reads', async () => {
  const member = await createMember({ seed: 'topics:context-search-and-topic:member' })
  const selected = classification({
    topicId: 'abilities',
    intent: 'adjust',
    details: { names: ['Fire%_ball', 'Quote"Slash\\Name'] },
  })
  const post = await createPost(member.user.id, { ...content, classification: selected })
  assert.deepEqual(
    (await listPosts({ q: 'fire%_ball', topics: ['abilities'], intents: ['adjust'] })).posts.map(
      (row) => row.id,
    ),
    [post.id],
  )
  assert.equal((await listPosts({ q: 'fire%_ball', intents: ['broken'] })).posts.length, 0)
  assert.equal((await listPosts({ q: 'fireXXball' })).posts.length, 0)
  assert.equal((await listPosts({ q: 'Quote"Slash\\Name' })).posts.length, 1)
  assert.deepEqual(
    (
      await listReviewQueue({ q: 'fire%_ball', topics: ['abilities'], intents: ['adjust'] })
    ).posts.map((row) => row.id),
    [post.id],
  )
  assert.equal((await listReviewQueue({ q: 'fire%_ball', intents: ['broken'] })).posts.length, 0)
  await getDatabase()
    .update(feedbackPost)
    .set({ classification: { ...selected, gameId: `${selectedGame.id}-other` } })
    .where(eq(feedbackPost.id, post.id))
  assert.equal(await getPost(post.id), undefined)
  assert.equal((await listPosts()).posts.length, 0)
  assert.equal((await listReviewQueue()).posts.length, 0)
})
