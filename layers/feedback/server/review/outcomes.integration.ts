import { createPublicId } from '../common/public-id.ts'
import { resolvePostId, resolveCommentId, resolveResponseId } from '../common/resource-ids.ts'
import { defaultFeedbackTags } from '../posts/tags.ts'
import { eq, sql } from 'drizzle-orm'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, test } from 'node:test'
import { Client } from 'pg'
import { eventLog } from '../../../../server/events/schema.ts'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import {
  applyMigrations,
  withMigrationDatabase,
} from '../../../../tests/helpers/migration-database.ts'
import { setUserRole } from '../../../auth/server/roles.ts'
import { user } from '../../../auth/server/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { createFeedbackPost } from '../../tests/fixtures.ts'
import { createComment } from '../discussion/create-comment.ts'
import { editComment } from '../discussion/edit-comment.ts'
import { getComment, listComments } from '../discussion/comment-queries.ts'
import { getReactions, setReaction } from '../discussion/reactions.ts'
import { getPost, listPosts } from '../posts/queries.ts'
import { listNotifications, markNotificationRead } from '../subscriptions/inbox.ts'
import { archivePost, setPostLocked } from './moderation.ts'
import { listDiscussion } from '../discussion/feed.ts'
import { editPost } from '../posts/editing.ts'
import {
  feedbackComment,
  feedbackNotification,
  feedbackOfficialResponse,
  feedbackPost,
  feedbackReview,
  feedbackTag,
  feedbackPostTag,
} from '../schema.ts'
import { setFollowing } from '../subscriptions/following.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { getOfficialResponse, getOutcome } from './outcome.ts'
import { getReview } from './review-queries.ts'
import { updateReview, updateReviews } from './update-review.ts'
import { publishResponse } from './publication.ts'
import { listReviewQueue } from './queue.ts'

const databaseUrl = process.env.OPINE_TEST_DATABASE_URL
assert.ok(databaseUrl, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, databaseUrl)
after(closeDatabase)
afterEach(async () => {
  const database = getDatabase()
  await database.delete(feedbackNotification)
  await database.delete(feedbackOfficialResponse)
  await database.delete(feedbackComment)
  await database.delete(feedbackPost)
  await database.delete(feedbackTag)
  await database.insert(feedbackTag).values(defaultFeedbackTags)
  await database.delete(eventLog)
  await database.delete(user)
})

function cursor(value: string) {
  return JSON.parse(Buffer.from(value, 'base64url').toString())
}

function status(code: number) {
  return (error: unknown) => error instanceof FeedbackWriteError && error.statusCode === code
}

async function discussion() {
  const author = await createMember({ name: 'Post author' })
  const manager = await createMember({ name: 'Community manager', roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: author.user.id })
  return { author, manager, post }
}

// Keep the suite's container while exercising a real upgrade from the prior schema.
test('the outcomes migration preserves existing posts, comments, follows, and receipts', async () => {
  await withMigrationDatabase(async (isolated) => {
    await applyMigrations(isolated, 0, 4)
    const actorId = randomUUID()
    const postId = randomUUID()
    const commentId = randomUUID()
    await isolated.query('insert into auth_user (id, name, email) values ($1, $2, $3)', [
      actorId,
      'Existing author',
      'existing@example.test',
    ])
    await isolated.query(
      "insert into feedback_post (id, author_id, category_id, title, description, version) select $1, $2, id, 'Existing proposal', 'Preserve this feedback', 3 from feedback_category limit 1",
      [postId, actorId],
    )
    await isolated.query(
      "insert into feedback_comment (id, post_id, author_id, body, type) values ($1, $2, $3, 'Existing question', 'question')",
      [commentId, postId, actorId],
    )
    await isolated.query('insert into feedback_follow (post_id, user_id) values ($1, $2)', [
      postId,
      actorId,
    ])
    await isolated.query(
      'insert into feedback_write_receipt (actor_id, request_id, operation, request_hash, result) values ($1, $2, $3, $4, $5)',
      [actorId, randomUUID(), 'create-comment', 'existing-hash', { id: commentId, version: 1 }],
    )
    const beforePost = (await isolated.query('select * from feedback_post')).rows[0]
    const preserved = ['feedback_comment', 'feedback_follow', 'feedback_write_receipt']
    const before = await Promise.all(
      preserved.map(async (table) => (await isolated.query(`select * from ${table}`)).rows),
    )
    await applyMigrations(isolated, 4, 5)
    const afterPost = (await isolated.query('select * from feedback_post')).rows[0]
    for (const [key, value] of Object.entries(beforePost)) assert.deepEqual(afterPost[key], value)
    assert.equal(afterPost.workflow_version, 1)
    for (const [index, table] of preserved.entries())
      assert.deepEqual((await isolated.query(`select * from ${table}`)).rows, before[index])
  })
})

test('concurrent official publications append independently and each notifies followers', async () => {
  const { author, manager, post } = await discussion()
  await setFollowing(author.user.id, post.id, true)
  await setFollowing(manager.user.id, post.id, true)
  const input = {
    body: 'We are reviewing this feedback.',
  }
  const attempts = await Promise.allSettled(
    Array.from({ length: 4 }, () => publishResponse(manager.user.id, post.id, input)),
  )
  const results = attempts
    .filter((attempt) => attempt.status === 'fulfilled')
    .map((attempt) => attempt.value)
  assert.equal(results.length, 4)
  const rejected = attempts.filter((attempt) => attempt.status === 'rejected')
  assert.equal(rejected.length, 0)
  const database = getDatabase()
  const responses = await database.select().from(feedbackOfficialResponse)
  assert.equal(responses.length, 4)
  assert.equal('previousStatus' in responses[0]!, false)
  assert.equal('status' in responses[0]!, false)
  const notifications = await database.select().from(feedbackNotification)
  assert.equal(notifications.length, 8)
  assert.deepEqual(
    new Set(notifications.map((row) => row.userId)),
    new Set([author.user.id, manager.user.id]),
  )
  for (const response of results)
    assert.equal(notifications.filter((row) => row.responseId === response.id).length, 2)
  const outcome = await getOutcome(post.id, manager.user.id)
  assert.equal('status' in outcome, false)
  assert.ok(results.some((response) => response.id === outcome.latestResponse?.id))
  assert.equal('version' in outcome, false)
  assert.equal(outcome?.canRespond, true)
  assert.equal((await database.select().from(feedbackReview)).length, 0)
  await setUserRole(manager.user.id, 'community-manager', false, null)
  assert.equal((await getOutcome(post.id, manager.user.id))?.canRespond, false)
  const publicResponse = await getOfficialResponse(post.id, results[0]!.id)
  assert.deepEqual(publicResponse?.author, { name: 'Community manager' })
  for (const privateValue of [manager.user.email, manager.user.id, manager.session.token])
    assert.ok(!JSON.stringify(publicResponse).includes(privateValue))
  assert.equal(await getOfficialResponse(randomUUID(), results[0]!.id), undefined)
})

test('official response limits count existing rows and expire', async () => {
  const { manager, post } = await discussion()
  const maximum = Number(process.env.FEEDBACK_RESPONSE_MAX ?? 20)
  await getDatabase()
    .insert(feedbackOfficialResponse)
    .values(
      Array.from({ length: maximum }, () => ({
        postId: post.id,
        authorId: manager.user.id,
        body: 'Existing response',
      })),
    )
  const input = { body: 'Another response' }
  await assert.rejects(publishResponse(manager.user.id, post.id, input), status(429))
  await getDatabase()
    .update(feedbackOfficialResponse)
    .set({ createdAt: new Date(Date.now() - 61_000) })
  assert.ok(await publishResponse(manager.user.id, post.id, input))
})

test('notification failure rolls back response so publication can be attempted again', async () => {
  const { author, manager, post } = await discussion()
  await setFollowing(author.user.id, post.id, true)
  const database = getDatabase()
  const input = { body: 'This is now planned.' }
  await database.execute(
    sql`create function reject_test_notification() returns trigger language plpgsql as $$ begin raise exception 'Simulated notification failure'; end $$`,
  )
  try {
    await database.execute(
      sql`create trigger reject_test_notification before insert on feedback_notification for each row execute function reject_test_notification()`,
    )
    try {
      await assert.rejects(publishResponse(manager.user.id, post.id, input))
      assert.equal((await database.select().from(feedbackOfficialResponse)).length, 0)
      assert.equal((await database.select().from(feedbackNotification)).length, 0)
      const outcome = await getOutcome(post.id)
      assert.equal(outcome.latestResponse, null)
    } finally {
      await database.execute(sql`drop trigger reject_test_notification on feedback_notification`)
    }
  } finally {
    await database.execute(sql`drop function reject_test_notification()`)
  }
  await publishResponse(manager.user.id, post.id, input)
  assert.equal((await database.select().from(feedbackNotification)).length, 1)
})

test('concurrent managers append responses while author edits preserve the current explanation', async () => {
  const { author, manager, post } = await discussion()
  const other = await createMember({ roles: ['community-manager'] })
  // Both representatives follow: publishing must not deadlock on each other's recipient rows.
  await setFollowing(manager.user.id, post.id, true)
  await setFollowing(other.user.id, post.id, true)
  const results = await Promise.allSettled(
    [manager, other].map((actor) =>
      publishResponse(actor.user.id, post.id, {
        body: 'We acknowledge the issue.',
      }),
    ),
  )
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 2)

  const edited = await editPost(author.user.id, post.id, {
    title: 'Clarified original feedback',
    description: post.description,
    desiredImprovement: null,
  })
  assert.equal(edited.post.title, 'Clarified original feedback')

  // A waiting/rounded timestamp may be ahead of the app clock. The next response
  // must still follow every prior comment in the discussion timeline.
  const priorCommentTime = new Date(Date.now() + 1000)
  await getDatabase().insert(feedbackComment).values({
    postId: post.id,
    authorId: author.user.id,
    body: 'A detail before the next response',
    type: 'discussion',
    createdAt: priorCommentTime,
  })
  const later = await publishResponse(manager.user.id, post.id, {
    body: 'Here is an additional detail.',
  })
  const current = await getOutcome(post.id)

  assert.equal('status' in current, false)
  assert.equal(current?.latestResponse?.id, later.id)
  assert.ok(current.latestResponse.createdAt.getTime() > priorCommentTime.getTime())
  assert.equal((await getReview(post.id)).commentsSinceResponse, 0)
  await updateReview(manager.user.id, post.id, { label: 'resolved' })
  await createComment(author.user.id, post.id, {
    body: 'Thank you for reviewing.',
    type: 'discussion',
  })
  assert.equal((await getReview(post.id)).commentsSinceResponse, 1)
  assert.equal((await getReview(post.id)).label, 'resolved')
  assert.equal((await getDatabase().select().from(feedbackNotification)).length, 6)
})

test('Opinion, Discussion and official feeds remain separate with stable bounded pagination and independent direct links', async () => {
  const { author, manager, post } = await discussion()
  const database = getDatabase()
  const createdAt = new Date('2026-02-01T12:00:00.123Z')
  const id = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`
  await database.insert(feedbackComment).values([
    {
      id: id(1),
      postId: post.id,
      authorId: author.user.id,
      body: 'Ordinary question',
      type: 'discussion',
      createdAt,
    },
    {
      id: id(3),
      postId: post.id,
      authorId: manager.user.id,
      body: 'A personal suggestion from a manager',
      type: 'suggestion',
      createdAt,
    },
    {
      id: id(5),
      postId: post.id,
      authorId: author.user.id,
      body: 'Another discussion comment',
      type: 'discussion',
      createdAt,
    },
  ])
  await database.insert(feedbackOfficialResponse).values(
    [2, 4].map((index) => ({
      id: id(index),
      postId: post.id,
      authorId: manager.user.id,
      body: `Official response ${index}`,
      createdAt,
    })),
  )
  const seen: string[] = []
  let next: string | null = null
  do {
    const page = await listDiscussion(post.id, {
      limit: 2,
      ...(next ? { cursor: cursor(next) } : {}),
    })
    assert.ok(page.entries.length <= 2)
    seen.push(
      ...page.entries.map((entry) =>
        entry.kind === 'comment' ? entry.comment.id : entry.response.id,
      ),
    )
    next = page.nextCursor
  } while (next)
  assert.deepEqual(seen, [3].map(id))
  const discussionPage = await listDiscussion(post.id, { type: 'discussion' })
  assert.deepEqual(
    discussionPage.entries.map((entry) => entry.kind === 'comment' && entry.comment.id),
    [1, 5].map(id),
  )
  const team = await listDiscussion(post.id, { type: 'team', limit: 1 })
  assert.equal(team.entries[0]?.kind, 'response')
  assert.ok(team.nextCursor)
  const nextTeam = await listDiscussion(post.id, {
    type: 'team',
    limit: 1,
    cursor: cursor(team.nextCursor),
  })
  assert.equal(nextTeam.entries.length, 1)
  assert.equal(nextTeam.nextCursor, null)
  const suggestions = await listDiscussion(post.id, { type: 'suggestion' })
  assert.equal(suggestions.entries.length, 1)
  assert.equal(suggestions.entries[0]?.kind, 'comment')
  assert.equal((await getOfficialResponse(post.id, id(2)))?.body, 'Official response 2')
})

test('the review queue defaults to all oldest posts and combines labels with any selected tags', async () => {
  const { author, manager, post } = await discussion()
  const database = getDatabase()
  const oldest = await createFeedbackPost({
    authorId: author.user.id,

    createdAt: new Date('2020-01-01'),
  })
  const second = await createFeedbackPost({
    authorId: author.user.id,

    createdAt: new Date('2020-01-02'),
  })
  const [tag] = await database
    .insert(feedbackTag)
    .values({
      name: 'Queue tag',
      description: 'Test topic',
      group: 'experience',
      templateKey: 'none',
      templateVersion: 1,
    })
    .returning()
  await database.insert(feedbackPostTag).values({ postId: second.id, tagId: tag!.id })
  const initial = await listReviewQueue({ limit: 1 })
  assert.deepEqual(
    initial.posts.map((row) => row.id),
    [oldest.id],
  )
  assert.ok(initial.nextCursor)
  const following = await listReviewQueue({
    limit: 1,
    cursor: cursor(initial.nextCursor),
  })
  assert.deepEqual(
    following.posts.map((row) => row.id),
    [second.id],
  )
  assert.deepEqual(
    (await listReviewQueue({ topics: [tag!.id] })).posts.map((row) => row.id),
    [second.id],
  )
  const [anotherTag] = await database
    .insert(feedbackTag)
    .values({
      name: 'Another queue tag',
      description: 'Test topic',
      group: 'experience',
      templateKey: 'none',
      templateVersion: 1,
    })
    .returning()
  await database.insert(feedbackPostTag).values([
    { postId: oldest.id, tagId: anotherTag!.id },
    { postId: second.id, tagId: anotherTag!.id },
  ])
  const topics = [tag!.id, anotherTag!.id]
  const taggedPage = await listReviewQueue({ topics, limit: 1 })
  assert.deepEqual(
    taggedPage.posts.map((row) => row.id),
    [oldest.id],
  )
  assert.ok(taggedPage.nextCursor)
  const taggedNext = await listReviewQueue({
    topics,
    limit: 1,
    cursor: cursor(taggedPage.nextCursor),
  })
  assert.deepEqual(
    taggedNext.posts.map((row) => row.id),
    [second.id],
  )
  assert.equal(taggedNext.nextCursor, null)
  await updateReview(manager.user.id, oldest.id, { label: 'resolved' })
  await updateReview(manager.user.id, second.id, { label: 'needs_action' })
  assert.deepEqual(
    (await listReviewQueue({ queue: 'resolved' })).posts.map((row) => row.id),
    [oldest.id],
  )
  assert.deepEqual(
    (await listReviewQueue({ queue: 'needs_action' })).posts.map((row) => row.id),
    [second.id],
  )
  assert.deepEqual(
    (await listReviewQueue({ queue: 'unlabelled' })).posts.map((row) => row.id),
    [post.id],
  )
  assert.equal((await listReviewQueue()).posts.length, 3)
})

test('official history uses one snapshot when publication commits after the post read', async () => {
  const { author, manager, post } = await discussion()
  const writer = new Client({ connectionString: databaseUrl })
  await writer.connect()
  let pending: ReturnType<typeof listDiscussion> | undefined
  try {
    await writer.query('begin')
    // Let the comment SELECT finish, then hold the response SELECT at the table lock.
    await writer.query('lock table feedback_official_response in access exclusive mode')
    // Prime the statistics cache before the reader starts, exercising refresh on polling.
    await writer.query('select pid from pg_stat_activity')
    pending = listDiscussion(post.id, { type: 'team', limit: 1 })
    const deadline = Date.now() + 4000
    while (true) {
      // Activity is cached for this transaction, even as other sessions advance.
      await writer.query('select pg_stat_clear_snapshot()')
      const waiting = await writer.query(`select 1 from pg_stat_activity
        where datname = current_database() and pid <> pg_backend_pid()
          and wait_event_type = 'Lock' and query like '%feedback_official_response%'
          and query like 'select%'`)
      if (waiting.rowCount) break
      assert.ok(Date.now() < deadline, 'discussion must reach the response SELECT')
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    await writer.query(
      `insert into feedback_comment (post_id, author_id, body, type, created_at, public_id)
       values ($1, $2, 'Concurrent comment', 'context', '2026-01-01T00:00:00Z', $3)`,
      [post.id, author.user.id, createPublicId()],
    )
    await writer.query(
      `insert into feedback_official_response (post_id, author_id, body, created_at, public_id)
       values ($1, $2, 'First response', '2026-01-01T00:00:01Z', $3),
              ($1, $2, 'Second response', '2026-01-01T00:00:02Z', $4)`,
      [post.id, manager.user.id, createPublicId(), createPublicId()],
    )
    await writer.query('commit')
    assert.deepEqual(await pending, {
      entries: [],
      nextCursor: null,
      participation: {
        canOpine: false,
        isPostAuthor: false,
        ownOpinion: null,
        hasArchivedOpinion: false,
      },
    })
    const nextRead = await listDiscussion(post.id, { type: 'team', limit: 1 })
    assert.equal(nextRead.entries[0]?.kind, 'response')
    assert.ok(nextRead.nextCursor)
  } finally {
    await writer.query('rollback')
    await pending?.catch(() => {})
    await writer.end()
  }
})

test('locking makes contributions read-only, preserves following, and logs only state changes', async () => {
  const { author, manager, post } = await discussion()
  const comment = await createComment(author.user.id, post.id, {
    body: 'A useful suggestion.',
    type: 'discussion',
  })
  const locked = await setPostLocked(manager.user.id, post.id, true)
  assert.ok(locked.lockedAt)
  assert.deepEqual(await setPostLocked(manager.user.id, post.id, true), locked)
  assert.equal((await getPost(post.id, author.user.id))?.canEdit, false)
  assert.equal((await getComment(post.id, comment.id, author.user.id))?.canEdit, false)
  const outcome = await getOutcome(post.id, manager.user.id)
  assert.equal(outcome.canModerate, true)
  assert.equal(outcome.canRespond, false)

  await assert.rejects(
    editPost(author.user.id, post.id, {
      title: post.title,
      description: post.description,
      desiredImprovement: null,
    }),
    status(423),
  )
  await assert.rejects(
    createComment(author.user.id, post.id, { body: 'Another idea.', type: 'discussion' }),
    status(423),
  )
  await assert.rejects(
    editComment(author.user.id, post.id, comment.id, {
      body: 'Changed idea.',
      type: 'discussion',
    }),
    status(423),
  )
  await assert.rejects(setReaction(author.user.id, post.id, 'agree'), status(423))
  await assert.rejects(
    publishResponse(manager.user.id, post.id, { body: 'Official answer.' }),
    status(423),
  )
  await setFollowing(author.user.id, post.id, true)
  await setFollowing(author.user.id, post.id, true)
  await setFollowing(author.user.id, post.id, false)
  await setFollowing(author.user.id, post.id, false)
  await setPostLocked(manager.user.id, post.id, false)
  assert.equal((await getPost(post.id, author.user.id))?.canEdit, true)
  await setReaction(author.user.id, post.id, 'agree')
  await setReaction(author.user.id, post.id, 'agree')
  await setReaction(author.user.id, post.id, null)
  const events = await getDatabase().select().from(eventLog)
  assert.equal(events.filter((event) => event.eventType === 'post.locked').length, 1)
  assert.equal(events.filter((event) => event.eventType === 'post.unlocked').length, 1)
  assert.equal(events.filter((event) => event.eventType === 'post.followed').length, 1)
  assert.equal(events.filter((event) => event.eventType === 'post.unfollowed').length, 1)
  assert.equal(events.filter((event) => event.eventType === 'reaction.changed').length, 2)
  assert.equal(events.filter((event) => event.eventType === 'comment.created').length, 1)
})

test('archiving hides every post projection and notification without deleting retained content', async () => {
  const { author, manager, post } = await discussion()
  await setFollowing(author.user.id, post.id, true)
  const comment = await createComment(author.user.id, post.id, {
    body: 'A useful suggestion.',
    type: 'discussion',
  })
  const response = await publishResponse(manager.user.id, post.id, {
    body: 'Official answer.',
  })
  const inbox = await listNotifications(author.user.id)
  assert.equal(inbox.unreadCount, 1)
  const notification = inbox.notifications[0]!
  await archivePost(manager.user.id, post.id)

  assert.equal(await getPost(post.id, manager.user.id), undefined)
  assert.equal((await listPosts()).posts.length, 0)
  assert.equal((await listReviewQueue({ queue: 'all' })).posts.length, 0)
  assert.equal(await getComment(post.id, comment.id), undefined)
  assert.equal(await getOfficialResponse(post.id, response.id), undefined)
  await assert.rejects(listComments(post.id), status(404))
  await assert.rejects(listDiscussion(post.id), status(404))
  await assert.rejects(listDiscussion(post.id, { type: 'team' }), status(404))
  await assert.rejects(getOutcome(post.id, manager.user.id), status(404))
  await assert.rejects(getReactions(post.id), status(404))
  assert.deepEqual(await listNotifications(author.user.id), {
    notifications: [],
    nextCursor: null,
    unreadCount: 0,
  })
  await assert.rejects(markNotificationRead(author.user.id, notification.id), status(404))
  await assert.rejects(setFollowing(author.user.id, post.id, true), status(404))
  await assert.rejects(setReaction(author.user.id, post.id, 'agree'), status(404))
  await assert.rejects(setPostLocked(manager.user.id, post.id, false), status(404))
  await assert.rejects(archivePost(manager.user.id, post.id), status(404))
  await assert.rejects(
    createComment(author.user.id, post.id, { body: 'Another idea.', type: 'discussion' }),
    status(404),
  )
  await assert.rejects(
    editComment(author.user.id, post.id, comment.id, {
      body: 'Edited idea.',
      type: 'discussion',
    }),
    status(404),
  )
  await assert.rejects(
    editPost(author.user.id, post.id, {
      title: post.title,
      description: post.description,
      desiredImprovement: null,
    }),
    status(404),
  )
  await assert.rejects(
    publishResponse(manager.user.id, post.id, { body: 'Another answer.' }),
    status(404),
  )
  assert.equal((await getDatabase().select().from(feedbackPost)).length, 1)
  assert.equal((await getDatabase().select().from(feedbackComment)).length, 1)
  assert.equal((await getDatabase().select().from(feedbackOfficialResponse)).length, 1)
  assert.equal((await getDatabase().select().from(feedbackNotification)).length, 1)
  const events = await getDatabase()
    .select()
    .from(eventLog)
    .where(eq(eventLog.eventType, 'post.archived'))
  assert.equal(events.length, 1)
  assert.equal(events[0]!.actorId, manager.user.id)
  assert.deepEqual(events[0]!.details, { postId: post.id })
})

test('a failed event insert rolls back moderation and its timestamp', async () => {
  const { manager, post } = await discussion()
  const database = getDatabase()
  await database.execute(
    sql`create function reject_test_event() returns trigger language plpgsql as $$ begin raise exception 'Simulated event failure'; end $$`,
  )
  try {
    await database.execute(
      sql`create trigger reject_test_event before insert on event_log for each row execute function reject_test_event()`,
    )
    try {
      await assert.rejects(setPostLocked(manager.user.id, post.id, true))
      await assert.rejects(archivePost(manager.user.id, post.id))
      const [stored] = await database
        .select()
        .from(feedbackPost)
        .where(eq(feedbackPost.id, post.id))
      assert.equal(stored!.lockedAt, null)
      assert.equal(stored!.archivedAt, null)
    } finally {
      await database.execute(sql`drop trigger reject_test_event on event_log`)
    }
  } finally {
    await database.execute(sql`drop function reject_test_event()`)
  }
})

test('a contribution waiting on moderation observes the committed lock or archive', async () => {
  const { author, post } = await discussion()
  const blocker = new Client({ connectionString: databaseUrl })
  await blocker.connect()
  try {
    for (const state of ['locked', 'archived'] as const) {
      await blocker.query('begin')
      const { rows } = await blocker.query('select pg_backend_pid() as pid')
      await blocker.query('select id from feedback_post where id = $1 for no key update', [post.id])
      const pending = createComment(author.user.id, post.id, {
        body: 'A concurrent suggestion.',
        type: 'suggestion',
      })
      // Attach the rejection handler before releasing the blocked request.
      const rejected = assert.rejects(pending, status(state === 'locked' ? 423 : 404))
      try {
        const deadline = Date.now() + 5000
        let waiting = false
        while (Date.now() < deadline) {
          const blocked = await blocker.query(
            'select 1 from pg_stat_activity where $1::integer = any(pg_blocking_pids(pid))',
            [rows[0].pid],
          )
          if (blocked.rowCount) {
            waiting = true
            break
          }
          await new Promise((resolve) => setTimeout(resolve, 10))
        }
        assert.ok(waiting, 'Comment must wait for the moderation transaction')
        if (state === 'locked') {
          await blocker.query('update feedback_post set locked_at = now() where id = $1', [post.id])
        } else {
          await blocker.query('update feedback_post set archived_at = now() where id = $1', [
            post.id,
          ])
        }
        await blocker.query('commit')
        await rejected
      } finally {
        await blocker.query('rollback')
        await rejected
      }
    }
    assert.equal((await getDatabase().select().from(feedbackComment)).length, 0)
    assert.equal((await getDatabase().select().from(eventLog)).length, 0)
  } finally {
    await blocker.end()
  }
})

test('public references resolve scoped resources and archived posts remain unavailable', async () => {
  const { author, manager, post } = await discussion()
  const otherPost = await createFeedbackPost({ authorId: author.user.id })
  const comment = await createComment(author.user.id, post.id, {
    body: 'A comment',
    type: 'discussion',
  })
  const response = await publishResponse(manager.user.id, post.id, {
    body: 'A response',
  })

  assert.equal(await resolvePostId(post.publicId), post.id)
  assert.equal(await resolvePostId(post.id), undefined)
  assert.equal(await resolveCommentId(post.id, comment.id), undefined)
  assert.equal(await resolveResponseId(post.id, response.id), undefined)
  assert.equal(await resolveCommentId(post.id, comment.publicId), comment.id)
  assert.equal(await resolveResponseId(post.id, response.publicId), response.id)
  assert.equal(await resolveCommentId(otherPost.id, comment.publicId), undefined)
  assert.equal(await resolveResponseId(otherPost.id, response.publicId), undefined)
  assert.equal(await resolvePostId('MissingId123'), undefined)
  assert.equal((await getComment(post.id, comment.id))?.postPublicId, post.publicId)
  assert.equal((await getOfficialResponse(post.id, response.id))?.postPublicId, post.publicId)

  await archivePost(manager.user.id, post.id)
  assert.equal(await resolvePostId(post.publicId), undefined)
  assert.equal(await getComment(post.id, comment.id), undefined)
  assert.equal(await getOfficialResponse(post.id, response.id), undefined)
})

test('comment and official response creation retry only public ID collisions', async (t) => {
  const { author, manager, post } = await discussion()
  const comment = await createComment(author.user.id, post.id, {
    body: 'First comment',
    type: 'discussion',
  })
  const response = await publishResponse(manager.user.id, post.id, {
    body: 'First response',
  })
  const originalComment = feedbackComment.publicId.defaultFn!
  const originalResponse = feedbackOfficialResponse.publicId.defaultFn!
  let commentAttempts = 0
  let responseAttempts = 0
  const commentDescriptor = Object.getOwnPropertyDescriptor(feedbackComment.publicId, 'defaultFn')!
  const responseDescriptor = Object.getOwnPropertyDescriptor(
    feedbackOfficialResponse.publicId,
    'defaultFn',
  )!
  t.after(() => {
    Object.defineProperty(feedbackComment.publicId, 'defaultFn', commentDescriptor)
    Object.defineProperty(feedbackOfficialResponse.publicId, 'defaultFn', responseDescriptor)
  })
  Object.defineProperty(feedbackComment.publicId, 'defaultFn', {
    value: () => (++commentAttempts === 1 ? comment.publicId : originalComment()),
  })
  Object.defineProperty(feedbackOfficialResponse.publicId, 'defaultFn', {
    value: () => (++responseAttempts === 1 ? response.publicId : originalResponse()),
  })
  const nextComment = await createComment(author.user.id, post.id, {
    body: 'Next comment',
    type: 'discussion',
  })
  const nextResponse = await publishResponse(manager.user.id, post.id, {
    body: 'Next response',
  })
  assert.equal(commentAttempts, 2)
  assert.equal(responseAttempts, 2)
  assert.notEqual(nextComment.publicId, comment.publicId)
  assert.notEqual(nextResponse.publicId, response.publicId)
})

test('private labels are optional, independent of activity, and absent from every public projection', async () => {
  const { author, manager, post } = await discussion()
  assert.deepEqual(await getReview(post.id), { label: null, commentsSinceResponse: null })
  await updateReview(manager.user.id, post.id, { label: null })
  assert.equal((await getDatabase().select().from(feedbackReview)).length, 0)
  await createComment(author.user.id, post.id, { body: 'Before response', type: 'discussion' })
  assert.equal((await getReview(post.id)).commentsSinceResponse, null)
  await updateReview(manager.user.id, post.id, { label: 'resolved' })
  await updateReview(manager.user.id, post.id, { label: 'resolved' })
  const response = await publishResponse(manager.user.id, post.id, { body: 'First response' })
  assert.deepEqual(await getReview(post.id), { label: 'resolved', commentsSinceResponse: 0 })
  await createComment(manager.user.id, post.id, { body: 'Manager comment', type: 'discussion' })
  await createComment(author.user.id, post.id, { body: 'After response', type: 'discussion' })
  assert.deepEqual(await getReview(post.id), { label: 'resolved', commentsSinceResponse: 1 })
  await updateReview(manager.user.id, post.id, { label: 'needs_action' })
  await publishResponse(manager.user.id, post.id, { body: 'Later response' })
  assert.deepEqual(await getReview(post.id), { label: 'needs_action', commentsSinceResponse: 0 })
  for (const value of [
    await getPost(post.id),
    await listPosts(),
    await getOutcome(post.id),
    await listDiscussion(post.id),
    await getOfficialResponse(post.id, response.id),
    await listNotifications(author.user.id),
  ]) {
    for (const field of [
      'label',
      'commentsSinceResponse',
      'reviewedAt',
      'reviewedBy',
      'handledThrough',
      'needsFollowUp',
      'latestCommentId',
    ]) {
      assert.equal(JSON.stringify(value).includes(`"${field}"`), false, field)
    }
  }
  await setPostLocked(manager.user.id, post.id, true)
  assert.equal((await updateReview(manager.user.id, post.id, { label: null })).label, null)
  const events = (
    await getDatabase().select().from(eventLog).orderBy(eventLog.createdAt, eventLog.id)
  ).filter((event) => event.eventType === 'feedback_review.updated')
  assert.deepEqual(
    events.map((event) => event.details),
    [
      { postId: post.id, label: 'resolved' },
      { postId: post.id, label: 'needs_action' },
      { postId: post.id, label: null },
    ],
  )
  await archivePost(manager.user.id, post.id)
  await assert.rejects(getReview(post.id), status(404))
  await assert.rejects(updateReview(manager.user.id, post.id, { label: 'resolved' }), status(404))
})

test('bulk labels are atomic, count changed posts, preserve locked posts and roll back failed events', async () => {
  const { author, manager, post } = await discussion()
  const other = await createFeedbackPost({ authorId: author.user.id })
  await setPostLocked(manager.user.id, other.id, true)
  const input = { postIds: [post.publicId, other.publicId], label: 'needs_action' as const }
  assert.deepEqual(await updateReviews(manager.user.id, input), { updated: 2 })
  assert.deepEqual(await updateReviews(manager.user.id, input), { updated: 0 })
  const attempts = await Promise.all([
    updateReviews(manager.user.id, { ...input, label: 'resolved' }),
    updateReviews(manager.user.id, {
      ...input,
      postIds: [...input.postIds].reverse(),
      label: 'resolved',
    }),
  ])
  assert.equal(
    attempts.reduce((sum, result) => sum + result.updated, 0),
    2,
  )
  await assert.rejects(
    updateReviews(manager.user.id, { postIds: [post.publicId, 'MissingId123'], label: null }),
    status(404),
  )
  assert.equal((await getReview(post.id)).label, 'resolved')
  const database = getDatabase()
  await database.execute(
    sql`create function reject_review_event() returns trigger language plpgsql as $$ begin raise exception 'Simulated review event failure'; end $$`,
  )
  try {
    await database.execute(
      sql`create trigger reject_review_event before insert on event_log for each row execute function reject_review_event()`,
    )
    try {
      await assert.rejects(updateReviews(manager.user.id, { ...input, label: null }))
      assert.equal((await getReview(post.id)).label, 'resolved')
      assert.equal((await getReview(other.id)).label, 'resolved')
    } finally {
      await database.execute(sql`drop trigger reject_review_event on event_log`)
    }
  } finally {
    await database.execute(sql`drop function reject_review_event()`)
  }
  await archivePost(manager.user.id, other.id)
  await assert.rejects(updateReviews(manager.user.id, { ...input, label: null }), status(404))
  assert.equal((await getReview(post.id)).label, 'resolved')
})

test('queue sorts paginate stable ties and place posts without responses after known comment counts', async () => {
  const { author, manager, post } = await discussion()
  const database = getDatabase()
  const a = await createFeedbackPost({
    authorId: author.user.id,
    createdAt: new Date('2020-01-01'),
  })
  const b = await createFeedbackPost({
    authorId: author.user.id,
    createdAt: new Date('2020-01-01'),
  })
  const c = await createFeedbackPost({
    authorId: author.user.id,
    createdAt: new Date('2020-01-02'),
  })
  for (const target of [a, b, c]) {
    await database.insert(feedbackOfficialResponse).values({
      postId: target.id,
      authorId: manager.user.id,
      body: 'Response',
      createdAt: new Date('2021-01-01'),
    })
  }
  await database.insert(feedbackComment).values([
    {
      postId: a.id,
      authorId: author.user.id,
      body: 'One',
      type: 'discussion',
      createdAt: new Date('2022-01-01'),
    },
    {
      postId: a.id,
      authorId: author.user.id,
      body: 'Two',
      type: 'discussion',
      createdAt: new Date('2022-01-02'),
    },
    {
      postId: b.id,
      authorId: author.user.id,
      body: 'One',
      type: 'discussion',
      createdAt: new Date('2022-01-01'),
    },
    {
      postId: b.id,
      authorId: author.user.id,
      body: 'Two',
      type: 'discussion',
      createdAt: new Date('2022-01-02'),
    },
    {
      postId: c.id,
      authorId: manager.user.id,
      body: 'Excluded manager',
      type: 'discussion',
      createdAt: new Date('2023-01-01'),
    },
  ])
  await database.update(feedbackPost).set({ updatedAt: new Date('2020-01-01') })
  for (const sort of ['oldest', 'newest_activity', 'most_comments'] as const) {
    const expected = (await listReviewQueue({ sort })).posts.map((row) => row.id)
    const seen: string[] = []
    let next: string | null = null
    do {
      const page = await listReviewQueue({
        sort,
        limit: 1,
        ...(next ? { cursor: cursor(next) } : {}),
      })
      seen.push(...page.posts.map((row) => row.id))
      next = page.nextCursor
    } while (next)
    assert.deepEqual(seen, expected)
    assert.equal(new Set(seen).size, 4)
  }
  const ordered = (await listReviewQueue({ sort: 'most_comments' })).posts
  assert.deepEqual(
    ordered.map((row) => row.commentsSinceResponse),
    [2, 2, 0, null],
  )
  assert.deepEqual(
    ordered.slice(0, 2).map((row) => row.id),
    [a.id, b.id].sort(),
  )
  assert.equal(ordered.at(-1)!.id, post.id)
  assert.equal((await listReviewQueue({ sort: 'newest_activity' })).posts[0]!.id, c.id)
})
