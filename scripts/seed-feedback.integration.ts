import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { eq } from 'drizzle-orm'
import { account, session, user, userRole } from '../layers/auth/server/schema.ts'
import {
  feedbackComment,
  feedbackOfficialResponse,
  feedbackPost,
} from '../layers/feedback/server/schema.ts'
import { closeDatabase, getDatabase } from '../server/db/index.ts'
import { resetDatabase } from '../server/db/maintenance.ts'
import { parseFeedbackSeed, seedFeedback } from './seed-feedback.ts'
import { feedbackSeedResponses, feedbackSeedLockedPosts } from './feedback-seed-responses.ts'

assert.ok(process.env.OPINE_TEST_DATABASE_URL, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
const databaseName = decodeURIComponent(new URL(process.env.DATABASE_URL!).pathname.slice(1))
after(closeDatabase)
afterEach(() => resetDatabase(databaseName))

function sample(posts: { id: string; authorName: string }[]) {
  return {
    complete: true,
    posts: posts.map(({ id, authorName }) => ({
      id,
      authorName,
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
  const input = sample([
    { id: 'post-0030', authorName: 'Maple Fox' },
    { id: 'post-0031', authorName: 'Maple Fox' },
  ])
  assert.deepEqual(await seedFeedback(input, 'https://example.test'), {
    createdPosts: 2,
    existingPosts: 0,
    createdResponses: 0,
    lockedPosts: 0,
  })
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
  const input = sample([
    { id: 'post-0030', authorName: 'Maple Fox' },
    { id: 'post-0031', authorName: 'Maple Fox' },
  ])
  const results = await Promise.all([
    seedFeedback(input, 'https://example.test'),
    seedFeedback(input, 'https://example.test'),
  ])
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
  assert.deepEqual(await seedFeedback(input, 'https://example.test'), {
    createdPosts: 0,
    existingPosts: 2,
    createdResponses: 0,
    lockedPosts: 0,
  })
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
  const input = sample([
    { id: 'post-0030', authorName: 'Maple Fox' },
    { id: 'post-0031', authorName: 'Maple Fox' },
  ])
  input.posts[1]!.classificationReview.needsReview = true
  await assert.rejects(seedFeedback(input, 'https://example.test'))
  assert.deepEqual(await getDatabase().select().from(feedbackPost), [])
  assert.deepEqual(await getDatabase().select().from(user), [])
})

test('a database insertion failure rolls back previously inserted posts and authors', async () => {
  const db = getDatabase()
  const input = sample([
    { id: 'post-0030', authorName: 'Maple Fox' },
    { id: 'post-0031', authorName: 'Cedar Owl' },
  ])
  const second = parseFeedbackSeed(input)[1]!
  await db.insert(user).values({
    id: 'existing-email-owner',
    name: 'Existing Member',
    email: `${second.authorId}@example.invalid`,
  })
  await assert.rejects(seedFeedback(input, 'https://example.test'))
  assert.deepEqual(await db.select().from(feedbackPost), [])
  const users = await db.select().from(user)
  assert.equal(users.length, 1)
  assert.equal(users[0]!.id, 'existing-email-owner')
})

function responseSample() {
  const input = sample([
    { id: 'post-0030', authorName: 'Maple Fox' },
    { id: 'post-0031', authorName: 'Maple Fox' },
  ])
  const ids = new Set([
    ...input.posts.map((post) => post.id),
    ...Object.keys(feedbackSeedResponses),
    ...Object.values(feedbackSeedResponses).flatMap((response) =>
      response.relatedPost ? [response.relatedPost] : [],
    ),
    ...feedbackSeedLockedPosts,
  ])
  input.posts = [...ids].map((id) => ({ ...input.posts[0]!, id }))
  return input
}

test('response seeding enriches existing posts once and preserves their lock state', async () => {
  const db = getDatabase()
  const input = responseSample()
  const posts = parseFeedbackSeed(input)
  const author = posts[0]!
  await db
    .insert(user)
    .values({ id: author.authorId, name: author.authorName, email: 'seed-author@example.invalid' })
  await db.insert(feedbackPost).values(
    posts.map((post) => ({
      id: post.id,
      authorId: post.authorId,
      title: post.title,
      description: post.description,
      classification: post.classification,
    })),
  )

  const results = await Promise.all([
    seedFeedback(input, 'https://example.test'),
    seedFeedback(input, 'https://example.test'),
  ])
  const responses = await db.select().from(feedbackOfficialResponse)
  const storedPosts = await db.select().from(feedbackPost)
  assert.equal(
    results.reduce((sum, result) => sum + result.createdResponses, 0),
    Object.keys(feedbackSeedResponses).length,
  )
  assert.ok(storedPosts.every((post) => post.lockedAt === null))
  for (const [seedId, expected] of Object.entries(feedbackSeedResponses)) {
    const post = posts.find((post) => post.seedId === seedId)!
    const actual = responses.find((response) => response.postId === post.id)!
    if (expected.relatedPost) {
      const target = posts.find((post) => post.seedId === expected.relatedPost)!
      const storedTarget = storedPosts.find((post) => post.id === target.id)!
      assert.equal(
        actual.body,
        `${expected.body}\n\nhttps://example.test/feedback/${storedTarget.publicId}`,
      )
    } else {
      assert.equal(actual.body, expected.body)
    }
  }
  assert.deepEqual(await db.select().from(account), [])
  assert.deepEqual(await db.select().from(userRole), [])
  await seedFeedback(input, 'https://example.test')
  assert.deepEqual(await db.select().from(feedbackOfficialResponse), responses)
})

test('a missing duplicate target rolls back the sample and its responses', async () => {
  const related = Object.entries(feedbackSeedResponses).find(([, response]) => response.relatedPost)
  assert.ok(related, 'The seed configuration includes a related-post response')
  const input = sample([{ id: related[0], authorName: 'Maple Fox' }])

  await assert.rejects(seedFeedback(input, 'https://example.test'), /Missing related sample post/)

  assert.deepEqual(await getDatabase().select().from(feedbackPost), [])
  assert.deepEqual(await getDatabase().select().from(feedbackOfficialResponse), [])
  assert.deepEqual(await getDatabase().select().from(user), [])
})

test('feedback seeding requires an explicit valid site origin', async () => {
  for (const origin of [
    '',
    'not a URL',
    'javascript:alert(1)',
    'https://name:secret@example.test',
  ]) {
    await assert.rejects(
      seedFeedback(sample([{ id: 'post-0030', authorName: 'Maple Fox' }]), origin),
    )
  }
  assert.deepEqual(await getDatabase().select().from(feedbackPost), [])
})

test('new seed posts apply configured locks once and preserve later unlocks', async () => {
  const input = responseSample()
  const result = await seedFeedback(input, 'https://example.test')
  const posts = parseFeedbackSeed(input)
  const db = getDatabase()
  const storedPosts = await db.select().from(feedbackPost)
  const expectedLockedIds = posts
    .filter((post) => feedbackSeedLockedPosts.has(post.seedId))
    .map((post) => post.id)
    .sort()
  const actualLockedIds = storedPosts
    .filter((post) => post.lockedAt)
    .map((post) => post.id)
    .sort()
  assert.deepEqual(actualLockedIds, expectedLockedIds)
  assert.equal(result.lockedPosts, expectedLockedIds.length)

  await db.update(feedbackPost).set({ lockedAt: null })
  const repeated = await seedFeedback(input, 'https://example.test')
  assert.equal(repeated.lockedPosts, 0)
  assert.ok((await db.select().from(feedbackPost)).every((post) => post.lockedAt === null))
})
