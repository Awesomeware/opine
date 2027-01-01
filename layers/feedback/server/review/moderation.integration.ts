import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { Client } from 'pg'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { getDatabase, closeDatabase } from '../../../../server/db/index.ts'
import { eventLog } from '../../../../server/events/schema.ts'
import { postingRestriction } from '../../../../server/participation/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { user, userRole } from '../../../auth/server/schema.ts'
import { setUserRole } from '../../../auth/server/roles.ts'
import { createFeedbackPost } from '../../tests/fixtures.ts'
import {
  feedbackComment,
  feedbackNotification,
  feedbackOfficialResponse,
  feedbackPost,
  feedbackReaction,
} from '../schema.ts'
import { createComment } from '../discussion/create-comment.ts'
import { editComment } from '../discussion/edit-comment.ts'
import { setReaction } from '../discussion/reactions.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { getModerationTarget, moderateAccount } from './moderation-actions.ts'
import {
  getModerationOverview,
  listModerationEvents,
  parseModerationQuery,
} from './moderation-queries.ts'

assert.ok(process.env.OPINE_TEST_DATABASE_URL, 'Use the isolated integration runner.')
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
after(closeDatabase)
afterEach(async () => {
  const db = getDatabase()
  await db.delete(feedbackNotification)
  await db.delete(feedbackOfficialResponse)
  await db.delete(feedbackComment)
  await db.delete(feedbackPost)
  await db.delete(eventLog)
  await db.delete(user)
})
const status = (code: number) => (error: unknown) =>
  error instanceof FeedbackWriteError && error.statusCode === code
async function context(body = 'A discussion comment') {
  const moderator = await createMember({
    seed: 'moderation:fixture:moderator',
    roles: ['community-manager'],
  })
  const target = await createMember({ seed: 'moderation:fixture:target' })
  const owner = await createMember({ seed: 'moderation:fixture:owner' })
  const post = await createFeedbackPost({ authorId: owner.user.id })
  const comment = await createComment(target.user.id, post.id, {
    body,
    type: 'discussion',
  })
  return { moderator: moderator.user.id, target: target.user.id, post, comment }
}

test('delete and timeout commit together, retain content, block edits and reactions, and reverse without restoring', async () => {
  const originalBody = 'Retain the original words.'
  const { moderator, target, post, comment } = await context(originalBody)
  const result = await moderateAccount(moderator, {
    targetUserId: target,
    expectedVersion: 0,
    action: 'timeout',
    days: 3,
    postId: post.id,
    commentId: comment.id,
    note: 'Repeated disruption',
  })
  assert.equal(result.target.version, 1)
  assert.equal(result.target.restriction?.kind, 'timeout')
  const [stored] = await getDatabase()
    .select()
    .from(feedbackComment)
    .where(eq(feedbackComment.id, comment.id))
  assert.ok(stored?.archivedAt)
  assert.equal(stored.body, originalBody)
  await assert.rejects(
    createComment(target, post.id, { body: 'Another', type: 'discussion' }),
    status(403),
  )
  await assert.rejects(editComment(target, post.id, comment.id, { body: 'Changed' }), status(403))
  await assert.rejects(setReaction(target, post.id, 'agree'), status(403))
  const events = await listModerationEvents(parseModerationQuery({ targetUserId: target }))
  assert.equal(events.items.length, 2)
  assert.equal(events.items[0]?.details.interventionId, events.items[1]?.details.interventionId)
  const overview = await getModerationOverview(parseModerationQuery({}))
  assert.equal(overview.users[0]?.totalActions, 2)
  assert.equal(overview.users[0]?.timeoutCount, 1)
  await moderateAccount(moderator, {
    targetUserId: target,
    expectedVersion: 1,
    action: 'remove-timeout',
  })
  assert.equal((await getModerationTarget(target)).restriction, null)
  await assert.rejects(editComment(target, post.id, comment.id, { body: 'Changed' }), status(404))
})

test('staff cannot be restricted and combined deletion rolls back', async () => {
  const { moderator, target, post, comment } = await context()
  await setUserRole(target, 'administrator', true, moderator)
  await assert.rejects(
    moderateAccount(moderator, {
      targetUserId: target,
      expectedVersion: 0,
      action: 'ban',
      commentId: comment.id,
      postId: post.id,
      hideAll: true,
    }),
    status(403),
  )
  const [stored] = await getDatabase()
    .select()
    .from(feedbackComment)
    .where(eq(feedbackComment.id, comment.id))
  assert.equal(stored?.archivedAt, null)
  await moderateAccount(moderator, {
    targetUserId: target,
    expectedVersion: 0,
    action: 'delete',
    commentId: comment.id,
    postId: post.id,
  })
})

test('ban cleanup archives each owned resource once and hides parent thread without deleting other authors', async () => {
  const { moderator, target, post, comment } = await context()
  const ownPost = await createFeedbackPost({ authorId: target })
  await createComment(moderator, ownPost.id, { body: 'Other author survives', type: 'discussion' })
  await setReaction(target, post.id, 'agree')
  await getDatabase()
    .insert(feedbackOfficialResponse)
    .values({ authorId: target, postId: post.id, body: 'Former staff response' })
  const result = await moderateAccount(moderator, {
    targetUserId: target,
    expectedVersion: 0,
    action: 'ban',
    hideAll: true,
  })
  assert.deepEqual(result.hidden, { posts: 1, comments: 1, reactions: 1, responses: 1 })
  const second = await moderateAccount(moderator, {
    targetUserId: target,
    expectedVersion: 1,
    action: 'ban',
    hideAll: true,
  })
  assert.deepEqual(second.hidden, { posts: 0, comments: 0, reactions: 0, responses: 0 })
  const events = await listModerationEvents(parseModerationQuery({ targetUserId: target }))
  assert.equal(events.items.length, 6)
  const overview = await getModerationOverview(parseModerationQuery({}))
  assert.equal(overview.users[0]?.totalActions, 5)
  assert.equal(overview.users[0]?.banCount, 1)
  assert.equal(
    overview.feedback.some((row) => row.postId === ownPost.id),
    false,
  )
  assert.ok(
    (await getModerationOverview(parseModerationQuery({ showDeleted: 'true' }))).feedback.find(
      (row) => row.postId === ownPost.id,
    )?.title,
  )
  await moderateAccount(moderator, { targetUserId: target, expectedVersion: 1, action: 'unban' })
  await setReaction(target, post.id, 'agree')
  const [reaction] = await getDatabase()
    .select()
    .from(feedbackReaction)
    .where(and(eq(feedbackReaction.userId, target), eq(feedbackReaction.postId, post.id)))
  assert.equal(reaction?.archivedAt, null)
  const [retained] = await getDatabase()
    .select()
    .from(feedbackComment)
    .where(eq(feedbackComment.id, comment.id))
  assert.ok(retained?.archivedAt)
  const [other] = await getDatabase()
    .select()
    .from(feedbackComment)
    .where(eq(feedbackComment.authorId, moderator))
  assert.equal(other?.archivedAt, null)
})

test('expiry restores participation, stale changes conflict, and ban cannot become timeout', async () => {
  const { moderator, target, post } = await context()
  await moderateAccount(moderator, {
    targetUserId: target,
    expectedVersion: 0,
    action: 'timeout',
    days: 1,
  })
  await getDatabase()
    .update(postingRestriction)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(postingRestriction.userId, target))
  assert.equal((await getModerationTarget(target)).restriction, null)
  await setReaction(target, post.id, 'agree')
  await assert.rejects(
    moderateAccount(moderator, { targetUserId: target, expectedVersion: 0, action: 'ban' }),
    status(409),
  )
  await moderateAccount(moderator, { targetUserId: target, expectedVersion: 1, action: 'ban' })
  await assert.rejects(
    moderateAccount(moderator, {
      targetUserId: target,
      expectedVersion: 2,
      action: 'timeout',
      days: 1,
    }),
    status(409),
  )
  await assert.rejects(
    setUserRole(target, 'community-manager', true, moderator),
    /Lift the posting restriction/,
  )
})

test('concurrent role grants and restrictions cannot produce restricted staff', async () => {
  const { moderator, target } = await context()
  const results = await Promise.allSettled([
    moderateAccount(moderator, { targetUserId: target, expectedVersion: 0, action: 'ban' }),
    setUserRole(target, 'administrator', true, moderator),
  ])
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
  const roles = await getDatabase().select().from(userRole).where(eq(userRole.userId, target))
  assert.ok(!(roles.length && (await getModerationTarget(target)).restriction))
})

test('moderation target references survive empty-account deletion attempts and invalid restriction states fail', async () => {
  const { moderator } = await context()
  const empty = await createMember({
    seed: 'moderation:moderation-target-references-survive:empty',
  })
  await moderateAccount(moderator, {
    targetUserId: empty.user.id,
    expectedVersion: 0,
    action: 'ban',
  })
  await assert.rejects(getDatabase().delete(user).where(eq(user.id, empty.user.id)))
  await assert.rejects(
    getDatabase()
      .update(postingRestriction)
      .set({ kind: null, expiresAt: new Date() })
      .where(eq(postingRestriction.userId, empty.user.id)),
  )
})

test('cleanup and restriction both roll back when event persistence fails', async () => {
  const { moderator, target, comment } = await context()
  const database = getDatabase()
  await database.execute(
    sql`create function reject_moderation_event() returns trigger language plpgsql as $$ begin raise exception 'Simulated moderation event failure'; end $$`,
  )
  try {
    await database.execute(
      sql`create trigger reject_moderation_event before insert on event_log for each row execute function reject_moderation_event()`,
    )
    try {
      await assert.rejects(
        moderateAccount(moderator, {
          targetUserId: target,
          expectedVersion: 0,
          action: 'ban',
          hideAll: true,
        }),
      )
      assert.equal((await getModerationTarget(target)).restriction, null)
      const [stored] = await database
        .select()
        .from(feedbackComment)
        .where(eq(feedbackComment.id, comment.id))
      assert.equal(stored?.archivedAt, null)
    } finally {
      await database.execute(sql`drop trigger reject_moderation_event on event_log`)
    }
  } finally {
    await database.execute(sql`drop function reject_moderation_event()`)
  }
})

for (const first of ['write', 'cleanup'] as const) {
  test(`${first} wins account lock: ban cleanup and participation serialize in both execution orders`, async () => {
    const { moderator, target, post } = await context()
    const blocker = new Client({ connectionString: process.env.OPINE_TEST_DATABASE_URL })
    await blocker.connect()
    const pending: Promise<unknown>[] = []
    try {
      await blocker.query('begin')
      const { rows } = await blocker.query('select pg_backend_pid() as pid')
      await blocker.query('select id from feedback_post where id = $1 for no key update', [post.id])
      const write = () =>
        createComment(target, post.id, { body: 'Serialized write', type: 'discussion' })
      const cleanup = () =>
        moderateAccount(moderator, {
          targetUserId: target,
          expectedVersion: 0,
          action: 'ban',
          hideAll: true,
        })
      pending.push(first === 'write' ? write() : cleanup())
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
      assert.ok(waiting, 'First operation holds the account lock while waiting for the post')
      pending.push(first === 'write' ? cleanup() : assert.rejects(write(), status(403)))
      await blocker.query('commit')
      await Promise.all(pending)
      const visible = await getDatabase()
        .select()
        .from(feedbackComment)
        .where(and(eq(feedbackComment.authorId, target), isNull(feedbackComment.archivedAt)))
      assert.equal(visible.length, 0)
    } finally {
      await blocker.query('rollback')
      await Promise.allSettled(pending)
      await blocker.end()
    }
  })
}

test('user ranking filters and literal searches apply before paging, with effective current restrictions', async () => {
  const database = getDatabase()
  const alpha = (
    await createMember({
      seed: 'moderation:user-ranking-filters-and:alpha',
      name: 'Workspace Alpha%',
    })
  ).user.id
  const beta = (
    await createMember({
      seed: 'moderation:user-ranking-filters-and:beta',
      name: 'Workspace Beta_',
    })
  ).user.id
  const gamma = (
    await createMember({
      seed: 'moderation:user-ranking-filters-and:gamma',
      name: 'Workspace Gamma',
    })
  ).user.id
  const delta = (
    await createMember({
      seed: 'moderation:user-ranking-filters-and:delta',
      name: 'Workspace Delta',
    })
  ).user.id
  const zeta = (
    await createMember({ seed: 'moderation:user-ranking-filters-and:zeta', name: 'Workspace Zeta' })
  ).user.id
  const histories = [
    {
      id: alpha,
      actions: [
        'user.timed_out',
        'user.timeout_changed',
        'user.timeout_removed',
        'comment.archived',
      ],
    },
    { id: beta, actions: ['user.banned', 'user.banned', 'user.banned'] },
    { id: gamma, actions: ['user.timed_out', 'user.timeout_changed'] },
    { id: delta, actions: ['user.timeout_removed'] },
  ]
  await database.insert(eventLog).values(
    histories.flatMap(({ id, actions }) =>
      actions.map((eventType) => ({
        eventType,
        actorId: null,
        targetUserId: id,
        details: { targetUserId: id },
      })),
    ),
  )
  await database.insert(eventLog).values({
    eventType: 'user.banned',
    targetUserId: zeta,
    createdAt: new Date(Date.now() - 90 * 86400000),
    details: { targetUserId: zeta },
  })
  await database.insert(postingRestriction).values([
    { userId: alpha, kind: 'timeout', expiresAt: new Date(Date.now() - 86400000) },
    { userId: beta, kind: 'ban' },
    { userId: gamma, kind: 'timeout', expiresAt: new Date(Date.now() + 86400000) },
    { userId: delta, kind: null },
    { userId: zeta, kind: 'ban' },
  ])
  const overview = (query: Record<string, string>) =>
    getModerationOverview(parseModerationQuery({ days: '7', userQuery: 'Workspace', ...query }))
  const first = await overview({ limit: '1' })
  assert.deepEqual(
    first.users.map((row) => row.userId),
    [alpha],
  )
  assert.equal(first.nextUserOffset, 1)
  assert.deepEqual(
    (await overview({ limit: '1', userOffset: '1' })).users.map((row) => row.userId),
    [beta],
  )
  assert.deepEqual(
    (await overview({ userQuery: '  zEtA ', limit: '1' })).users.map((row) => [
      row.userId,
      row.totalActions,
      row.restriction?.kind,
    ]),
    [[zeta, 0, 'ban']],
  )
  assert.deepEqual(
    (await overview({ userQuery: alpha.toUpperCase(), limit: '1' })).users.map((row) => row.userId),
    [alpha],
  )
  assert.deepEqual(
    (await overview({ userQuery: '%' })).users.map((row) => row.userId),
    [alpha],
  )
  assert.deepEqual(
    (await overview({ userQuery: '_' })).users.map((row) => row.userId),
    [beta],
  )
  assert.deepEqual(
    (await overview({ restriction: 'timeout', limit: '1' })).users.map((row) => row.userId),
    [gamma],
  )
  assert.deepEqual(
    (await overview({ restriction: 'none' })).users.map((row) => [row.userId, row.restriction]),
    [
      [alpha, null],
      [delta, null],
    ],
  )
  assert.deepEqual(
    (await overview({ restriction: 'ban', limit: '1', userOffset: '1' })).users.map(
      (row) => row.userId,
    ),
    [zeta],
  )
  const timeoutOrder = [alpha, gamma].sort()
  assert.deepEqual(
    (await overview({ userSort: 'timeouts', limit: '1' })).users.map((row) => row.userId),
    timeoutOrder.slice(0, 1),
  )
  assert.deepEqual(
    (await overview({ userSort: 'timeouts', limit: '1', userOffset: '1' })).users.map(
      (row) => row.userId,
    ),
    timeoutOrder.slice(1),
  )
  assert.deepEqual(
    (await overview({ userSort: 'bans', limit: '1' })).users.map((row) => row.userId),
    [beta],
  )
  assert.deepEqual(
    (await overview({ targetUserId: zeta })).users.map((row) => row.userId),
    [zeta],
  )
  assert.deepEqual(
    (await overview({ action: 'user.timeout_changed' })).users.find((row) => row.userId === alpha)
      ?.totalActions,
    1,
  )
})

test('feedback title search filters before paging and cannot match archived titles without Show deleted', async () => {
  const database = getDatabase()
  const author = (await createMember({ seed: 'moderation:feedback-title-search-filters:author' }))
    .user.id
  const primary = await createFeedbackPost({ authorId: author, title: 'Workspace public_ first' })
  const secondary = await createFeedbackPost({
    authorId: author,
    title: 'Workspace public% second',
  })
  const archived = await createFeedbackPost({
    authorId: author,
    title: 'Workspace Secret hidden',
    archivedAt: new Date(),
  })
  await createFeedbackPost({ authorId: author, title: 'Workspace public with no actions' })
  for (const [post, count] of [
    [primary, 3],
    [archived, 2],
    [secondary, 1],
  ] as const) {
    await database.insert(eventLog).values(
      Array.from({ length: count }, () => ({
        eventType: 'post.locked',
        details: { postId: post.id },
      })),
    )
  }
  const overview = (query: Record<string, string>) =>
    getModerationOverview(parseModerationQuery(query))
  const first = await overview({ feedbackQuery: '  PUBLIC ', limit: '1' })
  assert.deepEqual(
    first.feedback.map((row) => row.postId),
    [primary.id],
  )
  assert.equal(first.nextFeedbackOffset, 1)
  const second = await overview({ feedbackQuery: 'public', limit: '1', feedbackOffset: '1' })
  assert.deepEqual(
    second.feedback.map((row) => row.postId),
    [secondary.id],
  )
  assert.equal(second.nextFeedbackOffset, null)
  assert.deepEqual(
    (await overview({ feedbackQuery: '%' })).feedback.map((row) => row.postId),
    [secondary.id],
  )
  assert.deepEqual(
    (await overview({ feedbackQuery: '_' })).feedback.map((row) => row.postId),
    [primary.id],
  )
  assert.deepEqual((await overview({ feedbackQuery: 'secret' })).feedback, [])
  assert.deepEqual(
    (await overview({ feedbackQuery: 'secret', showDeleted: 'true' })).feedback.map((row) => [
      row.postId,
      row.title,
      row.archived,
    ]),
    [[archived.id, archived.title, true]],
  )
  assert.deepEqual(
    (await overview({})).feedback.map((row) => row.postId),
    [primary.id, secondary.id],
  )
  const visiblePage = await overview({ limit: '1', feedbackOffset: '1' })
  assert.deepEqual(
    visiblePage.feedback.map((row) => row.postId),
    [secondary.id],
  )
  assert.equal(visiblePage.nextFeedbackOffset, null)
  const deletedPage = await overview({ showDeleted: 'true', limit: '1', feedbackOffset: '1' })
  assert.deepEqual(
    deletedPage.feedback.map((row) => row.postId),
    [archived.id],
  )
  assert.equal(deletedPage.nextFeedbackOffset, 2)
  assert.deepEqual((await overview({ feedbackQuery: 'no actions' })).feedback, [])
})

test('event pages navigate both directions through timestamp ties without skipping filtered rows', async () => {
  const database = getDatabase()
  const target = (await createMember({ seed: 'moderation:event-pages-navigate-both:target' })).user
    .id
  const other = (await createMember({ seed: 'moderation:event-pages-navigate-both:other' })).user.id
  const post = await createFeedbackPost({
    authorId: target,
    title: 'Private archived source',
    archivedAt: new Date(),
  })
  const otherPost = await createFeedbackPost({ authorId: other })
  const createdAt = new Date()
  const id = (number: number) => `fae00000-0000-4000-8000-${number.toString().padStart(12, '0')}`
  const matchingIds = [1, 3, 5, 7, 9, 11, 13].map(id)
  await database.insert(eventLog).values(
    matchingIds.map((eventId) => ({
      id: eventId,
      eventType: 'user.banned',
      targetUserId: target,
      createdAt,
      details: { targetUserId: target, postId: post.id },
    })),
  )
  await database.insert(eventLog).values([
    {
      id: id(2),
      eventType: 'user.unbanned',
      targetUserId: target,
      createdAt,
      details: { targetUserId: target, postId: post.id },
    },
    {
      id: id(4),
      eventType: 'user.banned',
      targetUserId: other,
      createdAt,
      details: { targetUserId: other, postId: post.id },
    },
    {
      id: id(6),
      eventType: 'user.banned',
      targetUserId: target,
      createdAt,
      details: { targetUserId: target, postId: otherPost.id },
    },
    {
      id: id(8),
      eventType: 'user.banned',
      targetUserId: target,
      createdAt: new Date(Date.now() - 90 * 86400000),
      details: { targetUserId: target, postId: post.id },
    },
  ])
  const page = (query: Record<string, string> = {}) =>
    listModerationEvents(
      parseModerationQuery({
        days: '7',
        postId: post.id,
        targetUserId: target,
        action: 'user.banned',
        limit: '2',
        ...query,
      }),
    )
  const first = await page()
  assert.deepEqual(
    first.items.map((row) => row.id),
    [id(13), id(11)],
  )
  assert.equal(first.previousCursor, null)
  assert.ok(first.nextCursor)
  const second = await page({ cursor: first.nextCursor })
  assert.deepEqual(
    second.items.map((row) => row.id),
    [id(9), id(7)],
  )
  assert.ok(second.previousCursor)
  assert.ok(second.nextCursor)
  const third = await page({ cursor: second.nextCursor })
  assert.deepEqual(
    third.items.map((row) => row.id),
    [id(5), id(3)],
  )
  assert.ok(third.previousCursor)
  assert.ok(third.nextCursor)
  const last = await page({ cursor: third.nextCursor })
  assert.deepEqual(
    last.items.map((row) => row.id),
    [id(1)],
  )
  assert.equal(last.nextCursor, null)
  assert.ok(last.previousCursor)
  for (const result of [first, second, third, last]) {
    assert.ok(result.items.length <= 2)
    assert.ok(
      result.items.every((row) => row.post === null),
      'Archived source metadata stays hidden in every forward page',
    )
  }
  assert.deepEqual(
    [...first.items, ...second.items, ...third.items, ...last.items].map((row) => row.id),
    matchingIds.toReversed(),
  )

  // A shared later-page cursor works independently, without a client cursor stack.
  const previous = await page({ cursor: third.previousCursor, direction: 'previous' })
  assert.deepEqual(
    previous.items.map((row) => row.id),
    second.items.map((row) => row.id),
  )
  assert.ok(previous.previousCursor)
  assert.ok(previous.nextCursor)
  assert.ok(previous.items.every((row) => row.post === null))
  const roundTrip = await page({ cursor: previous.nextCursor })
  assert.deepEqual(
    roundTrip.items.map((row) => row.id),
    third.items.map((row) => row.id),
  )
  const latest = await page({ cursor: previous.previousCursor, direction: 'previous' })
  assert.deepEqual(
    latest.items.map((row) => row.id),
    first.items.map((row) => row.id),
  )
  assert.equal(latest.previousCursor, null)
  assert.ok(latest.nextCursor)
  assert.deepEqual(
    (await page({ cursor: latest.nextCursor })).items.map((row) => row.id),
    second.items.map((row) => row.id),
  )

  const revealed = await page({
    cursor: last.previousCursor,
    direction: 'previous',
    showDeleted: 'true',
  })
  assert.deepEqual(
    revealed.items.map((row) => row.id),
    third.items.map((row) => row.id),
  )
  assert.ok(revealed.items.every((row) => row.post?.title === post.title && row.post.archived))
  const empty = await page({
    cursor: third.previousCursor,
    direction: 'previous',
    action: 'user.timeout_changed',
  })
  assert.deepEqual(empty.items, [])
  assert.equal(empty.previousCursor, null)
  assert.equal(empty.nextCursor, null)
})
