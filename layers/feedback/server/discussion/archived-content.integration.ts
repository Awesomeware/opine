import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { user } from '../../../auth/server/schema.ts'
import { createFeedbackPost } from '../../tests/fixtures.ts'
import {
  feedbackComment,
  feedbackNotification,
  feedbackOfficialResponse,
  feedbackPost,
  feedbackReaction,
} from '../schema.ts'
import { getComment, listComments } from './comment-queries.ts'
import { listDiscussion } from './feed.ts'
import { getParticipationCounts } from './counts.ts'
import { getReactions } from './reactions.ts'
import { getPost, listPosts } from '../posts/queries.ts'
import { getOfficialResponse, getOutcome } from '../review/outcome.ts'
import { getReview } from '../review/review-queries.ts'
import { listReviewQueue } from '../review/queue.ts'
import { listNotifications, markNotificationRead } from '../subscriptions/inbox.ts'
import { inspectPost, listInspectionPosts, parseInspectionInput } from '../review/inspection.ts'
import { FeedbackWriteError } from '../common/errors.ts'

assert.ok(process.env.OPINE_TEST_DATABASE_URL, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
after(closeDatabase)
afterEach(async () => {
  const db = getDatabase()
  await db.delete(feedbackNotification)
  await db.delete(feedbackOfficialResponse)
  await db.delete(feedbackReaction)
  await db.delete(feedbackComment)
  await db.delete(feedbackPost)
  await db.delete(user)
})

test('archived contributions stay stored but disappear from feeds, counts and own-opinion content', async () => {
  const db = getDatabase()
  const author = await createMember({
    seed: 'archived-content:archived-contributions-stay-stored:author',
  })
  const member = await createMember({
    seed: 'archived-content:archived-contributions-stay-stored:member',
  })
  const neighbor = await createMember({
    seed: 'archived-content:archived-contributions-stay-stored:neighbor',
  })
  const post = await createFeedbackPost({ authorId: author.user.id })
  const archivedAt = new Date()
  const [hidden] = await db
    .insert(feedbackComment)
    .values({
      postId: post.id,
      authorId: member.user.id,
      body: 'Hidden opinion',
      type: 'context',
      archivedAt,
    })
    .returning()
  const [visible] = await db
    .insert(feedbackComment)
    .values({
      postId: post.id,
      authorId: neighbor.user.id,
      body: 'Visible opinion',
      type: 'context',
    })
    .returning()
  await db.insert(feedbackComment).values([
    {
      postId: post.id,
      authorId: member.user.id,
      body: 'Hidden discussion',
      type: 'discussion',
      archivedAt,
    },
    { postId: post.id, authorId: neighbor.user.id, body: 'Visible discussion', type: 'discussion' },
  ])
  await db.insert(feedbackReaction).values([
    { postId: post.id, userId: member.user.id, kind: 'agree', archivedAt },
    { postId: post.id, userId: neighbor.user.id, kind: 'disagree' },
  ])
  assert.equal(await getComment(post.id, hidden!.id, member.user.id), undefined)
  const page = await listDiscussion(post.id, { limit: 1 }, member.user.id)
  assert.deepEqual(
    page.entries.map((entry) => entry.kind === 'comment' && entry.comment.id),
    [visible!.id],
  )
  assert.equal(page.nextCursor, null)
  assert.deepEqual(page.participation, {
    canOpine: false,
    isPostAuthor: false,
    ownOpinion: null,
    hasArchivedOpinion: true,
  })
  assert.equal(
    (await listDiscussion(post.id, {}, neighbor.user.id)).participation.ownOpinion?.id,
    visible!.id,
  )
  assert.equal((await listComments(post.id, { type: 'discussion' })).comments.length, 1)
  const counts = { opinionCount: 1, discussionCount: 1, agreeCount: 0, disagreeCount: 1 }
  assert.deepEqual(await getParticipationCounts(post.id), counts)
  assert.deepEqual(await getReactions(post.id, member.user.id), {
    agree: 0,
    disagree: 1,
    mine: null,
  })
  for (const result of [await getPost(post.id), (await listPosts()).posts[0]]) {
    for (const [key, count] of Object.entries(counts))
      assert.equal(result![key as keyof typeof result], count)
  }
  assert.equal(
    (await db.select().from(feedbackComment).where(eq(feedbackComment.id, hidden!.id)))[0]!.body,
    'Hidden opinion',
  )
})

test('archived responses do not leak through outcomes, response links, inbox or review baselines', async () => {
  const db = getDatabase()
  const author = await createMember({ seed: 'archived-content:archived-responses-do-not:author' })
  const member = await createMember({ seed: 'archived-content:archived-responses-do-not:member' })
  const manager = await createMember({
    seed: 'archived-content:archived-responses-do-not:manager',
    roles: ['community-manager'],
  })
  const post = await createFeedbackPost({
    authorId: author.user.id,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  })
  const archivedAt = new Date()
  const [visible, hidden] = await db
    .insert(feedbackOfficialResponse)
    .values([
      {
        postId: post.id,
        authorId: manager.user.id,
        body: 'Visible response',
        createdAt: new Date('2026-01-02'),
      },
      {
        postId: post.id,
        authorId: manager.user.id,
        body: 'Hidden response',
        createdAt: new Date('2026-01-05'),
        archivedAt,
      },
    ])
    .returning()
  await db.insert(feedbackComment).values([
    {
      postId: post.id,
      authorId: member.user.id,
      body: 'Visible follow-up',
      type: 'discussion',
      createdAt: new Date('2026-01-03'),
    },
    {
      postId: post.id,
      authorId: member.user.id,
      body: 'Hidden follow-up',
      type: 'discussion',
      createdAt: new Date('2026-01-06'),
      archivedAt,
    },
  ])
  const [notification] = await db
    .insert(feedbackNotification)
    .values({ responseId: hidden!.id, userId: member.user.id })
    .returning()
  assert.equal(await getOfficialResponse(post.id, hidden!.id), undefined)
  assert.equal((await getOutcome(post.id)).latestResponse?.id, visible!.id)
  assert.equal((await getPost(post.id))?.latestResponsePublicId, visible!.publicId)
  const feed = await listDiscussion(post.id, { type: 'team', limit: 1 })
  assert.equal(feed.entries.length, 1)
  assert.equal(feed.nextCursor, null)
  assert.equal(feed.entries[0]!.kind === 'response' && feed.entries[0]!.response.id, visible!.id)
  assert.deepEqual(await listNotifications(member.user.id), {
    notifications: [],
    nextCursor: null,
    unreadCount: 0,
  })
  await assert.rejects(
    markNotificationRead(member.user.id, notification!.id),
    (error: unknown) => error instanceof FeedbackWriteError && error.statusCode === 404,
  )
  assert.equal((await getReview(post.id)).commentsSinceResponse, 1)
  const competing = await createFeedbackPost({
    authorId: author.user.id,
    createdAt: new Date('2026-01-04'),
    updatedAt: new Date('2026-01-04'),
  })
  assert.equal((await listReviewQueue({ sort: 'newest_activity' })).posts[0]?.id, competing.id)
  await db
    .update(feedbackOfficialResponse)
    .set({ archivedAt })
    .where(eq(feedbackOfficialResponse.id, visible!.id))
  assert.equal((await getReview(post.id)).commentsSinceResponse, null)
  assert.equal((await getOutcome(post.id)).latestResponse, null)
  assert.equal((await getPost(post.id))?.latestResponsePublicId, null)
  assert.equal((await db.select().from(feedbackOfficialResponse)).length, 2)
})

test('CM inspection requires explicit deleted inclusion and paginates retained content', async () => {
  const db = getDatabase()
  const author = await createMember({
    seed: 'archived-content:cm-inspection-requires-explicit:author',
  })
  const post = await createFeedbackPost({ authorId: author.user.id })
  const archivedAt = new Date()
  const [hidden] = await db
    .insert(feedbackComment)
    .values({
      postId: post.id,
      authorId: author.user.id,
      body: 'Retained deleted discussion',
      type: 'discussion',
      archivedAt,
    })
    .returning()
  await db
    .insert(feedbackOfficialResponse)
    .values({ postId: post.id, authorId: author.user.id, body: 'Retained response', archivedAt })
  await db
    .insert(feedbackReaction)
    .values({ postId: post.id, userId: author.user.id, kind: 'agree', archivedAt })
  assert.equal((await inspectPost(post.publicId)).entries.length, 0)
  const inspected = await inspectPost(post.publicId, { showDeleted: true, limit: 1 })
  assert.equal(inspected.entries[0]!.id, hidden!.id)
  assert.equal(inspected.entries[0]!.archivedAt?.getTime(), archivedAt.getTime())
  await db.insert(feedbackComment).values({
    postId: post.id,
    authorId: author.user.id,
    body: 'Second deleted discussion',
    type: 'discussion',
    archivedAt,
    createdAt: new Date(Date.now() + 1000),
  })
  const firstPage = await inspectPost(post.publicId, { showDeleted: true, limit: 1 })
  assert.ok(firstPage.nextCursor)
  const secondPage = await inspectPost(
    post.publicId,
    parseInspectionInput({ showDeleted: 'true', limit: '1', cursor: firstPage.nextCursor }),
  )
  assert.equal(secondPage.entries.length, 1)
  assert.notEqual(secondPage.entries[0]!.id, firstPage.entries[0]!.id)
  assert.equal(secondPage.nextCursor, null)
  for (const kind of ['responses', 'reactions'] as const) {
    assert.equal((await inspectPost(post.publicId, { kind })).entries.length, 0)
    assert.equal((await inspectPost(post.publicId, { kind, showDeleted: true })).entries.length, 1)
  }
  await db.update(feedbackPost).set({ archivedAt }).where(eq(feedbackPost.id, post.id))
  assert.equal((await listInspectionPosts()).posts.length, 0)
  assert.equal((await listInspectionPosts({ showDeleted: true })).posts[0]!.id, post.id)
  await assert.rejects(
    inspectPost(post.publicId),
    (error: unknown) => error instanceof FeedbackWriteError && error.statusCode === 404,
  )
  assert.equal(
    (await inspectPost(post.publicId, { showDeleted: true })).post.description,
    post.description,
  )
  assert.equal((await listPosts()).posts.length, 0)
  assert.equal(parseInspectionInput({}).showDeleted, false)
  assert.throws(() => parseInspectionInput({ showDeleted: 'yes' }))
  assert.throws(() => parseInspectionInput({ showDeleted: ['true'] }))
  assert.throws(() => parseInspectionInput({ limit: '100' }))
  assert.throws(() => parseInspectionInput({ kind: 'reactions', cursor: ['forged'] }))
})
