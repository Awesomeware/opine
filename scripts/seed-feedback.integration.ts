import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { eq } from 'drizzle-orm'
import { account, session, user, userRole } from '../layers/auth/server/schema.ts'
import { feedbackComment, feedbackPost } from '../layers/feedback/server/schema.ts'
import { closeDatabase, getDatabase } from '../server/db/index.ts'
import { resetDatabase } from '../server/db/maintenance.ts'
import { parseFeedbackSeed, seedFeedback } from './seed-feedback.ts'

assert.ok(process.env.OPINE_TEST_DATABASE_URL, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
const databaseName = decodeURIComponent(new URL(process.env.DATABASE_URL!).pathname.slice(1))
after(closeDatabase)
afterEach(() => resetDatabase(databaseName))

function sample() {
  return {
    complete: true,
    posts: ['post-0001', 'post-0002'].map((id) => ({
      id,
      authorName: 'Maple Fox',
      createdAt: '2026-12-25T10:20:30.123Z',
      title: '  Better maps  ',
      description: '  Please improve maps.\n\nKeep this paragraph.  ',
      classification: {
        gameId: 'eqlegends',
        topicId: 'interface',
        intent: 'suggest',
        details: { feature: 'Map' },
      },
      classificationReview: { needsReview: false, flags: [] },
      reviewFlags: [],
    })),
  }
}

test('feedback seed is additive, retains full content and creates shared authors without access or replies', async () => {
  const db = getDatabase()
  await db
    .insert(user)
    .values({ id: 'existing-member', name: 'Existing Member', email: 'existing@example.invalid' })
  const [existing] = await db
    .insert(feedbackPost)
    .values({
      authorId: 'existing-member',
      title: 'Existing post',
      description: 'Keep existing data',
      classification: { gameId: 'eqlegends', topicId: 'general', intent: 'question', details: {} },
    })
    .returning()
  const input = sample()
  assert.deepEqual(await seedFeedback(input), { createdPosts: 2, existingPosts: 0 })
  assert.equal((await db.select().from(feedbackPost)).length, 3)
  assert.equal((await db.select().from(user)).length, 2)
  assert.deepEqual(
    (await db.select().from(feedbackPost).where(eq(feedbackPost.id, existing!.id)))[0],
    existing,
  )
  for (const parsed of parseFeedbackSeed(input)) {
    const [stored] = await db.select().from(feedbackPost).where(eq(feedbackPost.id, parsed.id))
    assert.ok(stored)
    assert.equal(stored.title, parsed.title)
    assert.equal(stored.description, parsed.description)
    assert.equal(stored.authorId, parsed.authorId)
    assert.deepEqual(stored.classification, parsed.classification)
    assert.deepEqual(stored.createdAt, parsed.createdAt)
  }
  assert.deepEqual(await db.select().from(account), [])
  assert.deepEqual(await db.select().from(session), [])
  assert.deepEqual(await db.select().from(userRole), [])
  assert.deepEqual(await db.select().from(feedbackComment), [])
})

test('concurrent and repeated feedback seeds insert once and preserve local edits', async () => {
  const db = getDatabase()
  const input = sample()
  const results = await Promise.all([seedFeedback(input), seedFeedback(input)])
  assert.equal(
    results.reduce((total, result) => total + result.createdPosts, 0),
    2,
  )
  assert.equal((await db.select().from(feedbackPost)).length, 2)
  assert.equal((await db.select().from(user)).length, 1)
  const parsed = parseFeedbackSeed(input)[0]!
  await db
    .update(feedbackPost)
    .set({ title: 'Locally edited title' })
    .where(eq(feedbackPost.id, parsed.id))
  await db.update(user).set({ name: 'Locally edited author' }).where(eq(user.id, parsed.authorId))
  assert.deepEqual(await seedFeedback(input), { createdPosts: 0, existingPosts: 2 })
  assert.equal(
    (await db.select().from(feedbackPost).where(eq(feedbackPost.id, parsed.id)))[0]!.title,
    'Locally edited title',
  )
  assert.equal(
    (await db.select().from(user).where(eq(user.id, parsed.authorId)))[0]!.name,
    'Locally edited author',
  )
})

test('an invalid later feedback entry leaves the entire batch uninserted', async () => {
  const input = sample()
  input.posts[1]!.classificationReview.needsReview = true
  await assert.rejects(seedFeedback(input))
  assert.deepEqual(await getDatabase().select().from(feedbackPost), [])
  assert.deepEqual(await getDatabase().select().from(user), [])
})

test('a database insertion failure rolls back previously inserted posts and authors', async () => {
  const db = getDatabase()
  const input = sample()
  input.posts[1]!.authorName = 'Cedar Owl'
  const second = parseFeedbackSeed(input)[1]!
  await db.insert(user).values({
    id: 'existing-email-owner',
    name: 'Existing Member',
    email: `${second.authorId}@example.invalid`,
  })
  await assert.rejects(seedFeedback(input))
  assert.deepEqual(await db.select().from(feedbackPost), [])
  const users = await db.select().from(user)
  assert.equal(users.length, 1)
  assert.equal(users[0]!.id, 'existing-email-owner')
})
