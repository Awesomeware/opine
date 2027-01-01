import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { eventLog } from '../../../../server/events/schema.ts'
import { user } from '../../../auth/server/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { classification, createFeedbackPost } from '../../tests/fixtures.ts'
import type { FeedbackClassification } from '../../shared/posts/classification.ts'
import { defaultAnalyticsFilters } from '../../shared/analytics/contracts.ts'
import { feedbackPost, feedbackReview } from '../schema.ts'
import { getFeedbackAnalytics } from './queries.ts'

assert.ok(process.env.OPINE_TEST_DATABASE_URL, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
after(closeDatabase)
afterEach(async () => {
  await getDatabase().delete(feedbackPost)
  await getDatabase().delete(eventLog)
  await getDatabase().delete(user)
})

const filters = defaultAnalyticsFilters

async function fixtures(createdAt: Date) {
  const member = await createMember({ seed: 'analytics:fixture:member' })
  return async (
    selected: Partial<FeedbackClassification>,
    options: Partial<typeof feedbackPost.$inferInsert> = {},
  ) =>
    createFeedbackPost({
      authorId: member.user.id,
      title: 'Feedback about the game',
      description: 'Public feedback details.',
      classification: classification(selected),
      createdAt,
      ...options,
    })
}

test('named subjects use explicit fields, normalized distinct posts and the same drilldown predicate', async () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const make = await fixtures(new Date('2026-11-15T12:00:00Z'))
  const ability = await make(
    {
      topicId: 'abilities',
      intent: 'broken',
      details: {
        names: ['  Harm\tTouch ', 'harm touch', 'HARM\u00a0TOUCH', 'Rampage', 'Slash/Ability'],
        classes: ' Shadowknight / Druid / DRUID ',
      },
    },
    { lockedAt: now },
  )
  await getDatabase().insert(feedbackReview).values({ postId: ability.id, label: 'needs_action' })
  await make({
    topicId: 'items',
    intent: 'adjust',
    details: { names: ['Harm Touch'], classes: 'Druid' },
  })
  await make({ topicId: 'abilities', intent: 'suggest', details: { classes: 'Druid / Warrior' } })
  await make({
    topicId: 'encounters',
    intent: 'broken',
    details: { zone: '  Plane\n of Hate ', names: ['Not an item'] },
  })
  await make({
    topicId: 'quests',
    intent: 'question',
    details: { zone: 'plane of hate', names: ['Not an ability'] },
  })
  await make({
    topicId: 'economy',
    details: { names: ['Not an item'] },
  })
  await make({
    topicId: 'communication',
    details: { reference: 'https://example.test/Not-a-subject' },
  })
  await make({ intent: 'suggest', details: {} }, { title: 'Druid interface improvements' })
  await make(
    { topicId: 'abilities', details: { names: ['Archived'], classes: 'Druid' } },
    { archivedAt: now },
  )
  await make({
    gameId: 'another-game',
    topicId: 'abilities',
    intent: 'broken',
    details: { names: ['Foreign ability'] },
  })
  const result = await getFeedbackAnalytics(filters, now)
  assert.deepEqual(result.totals, { posts: 8, bugs: 2, named: 5 })
  assert.deepEqual(
    result.subjects.map(({ type, key, posts, bugs }) => ({ type, key, posts, bugs })),
    [
      { type: 'class', key: 'druid', posts: 3, bugs: 1 },
      { type: 'zone', key: 'plane of hate', posts: 2, bugs: 1 },
      { type: 'ability', key: 'ability', posts: 1, bugs: 1 },
      { type: 'ability', key: 'harm touch', posts: 1, bugs: 1 },
      { type: 'item', key: 'harm touch', posts: 1, bugs: 0 },
      { type: 'ability', key: 'rampage', posts: 1, bugs: 1 },
      { type: 'class', key: 'shadowknight', posts: 1, bugs: 1 },
      { type: 'ability', key: 'slash', posts: 1, bugs: 1 },
      { type: 'class', key: 'warrior', posts: 1, bugs: 0 },
    ],
  )
  for (const subject of result.subjects) {
    const matching = await getFeedbackAnalytics(
      { ...filters, subjectType: subject.type, subject: subject.key },
      now,
    )
    assert.equal(matching.results.total, subject.posts)
    assert.equal(matching.results.posts.length, subject.posts)
    const bugs = await getFeedbackAnalytics(
      { ...filters, subjectType: subject.type, subject: subject.key, intent: 'broken' },
      now,
    )
    assert.equal(bugs.results.total, subject.bugs)
  }
  const broad = await getFeedbackAnalytics({ ...filters, q: 'Druid' }, now)
  assert.equal(broad.results.total, 4)
  const suggestions = await getFeedbackAnalytics({ ...filters, q: 'Druid', intent: 'suggest' }, now)
  assert.equal(suggestions.results.total, 2)
  assert.deepEqual(suggestions.totals, { posts: 2, bugs: 0, named: 1 })
  assert.ok(result.results.posts.some((post) => post.id === ability.id && post.lockedAt))
  const output = JSON.stringify(result)
  for (const privateKey of [
    'needs_action',
    'commentsSinceResponse',
    'email',
    'authorId',
    'session',
    'token',
  ]) {
    assert.ok(!output.includes(privateKey), privateKey)
  }
})

test('all configured groups split punctuation without splitting whitespace or counting duplicate names twice', async () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const make = await fixtures(new Date('2026-11-15T12:00:00Z'))
  const post = await make({
    topicId: 'abilities',
    intent: 'broken',
    details: {
      names: ['Harm Touch / Rampage-Thrash, Harm\u00a0Touch;Rampage', 'THRASH', ' / ; '],
      classes: 'Shadow Knight / Druid-Druid, Warrior;SHADOW\u202fKNIGHT',
    },
  })
  await make({
    topicId: 'items',
    intent: 'question',
    details: { names: ['Harm Touch; Checkmate/Checkmate'], classes: 'Shadow Knight' },
  })
  const result = await getFeedbackAnalytics(filters, now)
  assert.deepEqual(result.totals, { posts: 2, bugs: 1, named: 2 })
  const keys = result.subjects.map(({ type, key }) => `${type}:${key}`).sort()
  assert.deepEqual(keys, [
    'ability:harm touch',
    'ability:rampage',
    'ability:thrash',
    'class:druid',
    'class:shadow knight',
    'class:warrior',
    'item:checkmate',
    'item:harm touch',
  ])
  for (const subject of result.subjects) {
    const matching = await getFeedbackAnalytics(
      { ...filters, subjectType: subject.type, subject: subject.key },
      now,
    )
    assert.equal(subject.posts, subject.key === 'shadow knight' ? 2 : 1)
    assert.equal(matching.results.total, subject.posts)
    assert.equal(matching.results.posts.length, subject.posts)
    if (subject.type === 'ability') assert.equal(matching.results.posts[0]!.id, post.id)
    const bugs = await getFeedbackAnalytics(
      { ...filters, subjectType: subject.type, subject: subject.key, intent: 'broken' },
      now,
    )
    assert.equal(bugs.results.total, subject.bugs)
  }
})

test('UTC range boundaries, monthly clipping, zero buckets and pagination stay count-consistent', async () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const make = await fixtures(new Date('2026-11-15T12:00:00Z'))
  for (const date of [
    '2026-11-05T11:59:59.999Z',
    '2026-12-05T12:00:00Z',
    '2026-12-05T12:00:00.001Z',
  ]) {
    await make({ intent: 'broken' }, { createdAt: new Date(date) })
  }
  for (let index = 0; index < 12; index++) {
    await make(
      { intent: 'broken', topicId: 'encounters', details: { zone: 'PoH' } },
      {
        createdAt: new Date(
          index === 0
            ? '2026-11-05T12:00:00Z'
            : index === 1
              ? '2026-12-05T11:59:59.999Z'
              : '2026-11-15T00:00:00Z',
        ),
      },
    )
  }
  const first = await getFeedbackAnalytics(filters, now)
  assert.deepEqual(first.range, {
    start: '2026-11-05T12:00:00.000Z',
    end: '2026-12-05T12:00:00.000Z',
  })
  assert.equal(first.totals.posts, 12)
  assert.equal(first.results.posts.length, 10)
  assert.equal(first.results.total, 12)
  assert.equal(first.results.pageSize, 10)
  const last = await getFeedbackAnalytics({ ...filters, page: 9999 }, now)
  assert.equal(last.results.page, 2)
  assert.equal(last.results.posts.length, 2)
  assert.equal(
    new Set([...first.results.posts, ...last.results.posts].map((post) => post.id)).size,
    12,
  )
  for (const period of ['week', 'month'] as const) {
    const summary = await getFeedbackAnalytics({ ...filters, period }, now)
    assert.equal(
      summary.buckets.reduce((sum, bucket) => sum + bucket.count, 0),
      12,
    )
    assert.equal(summary.buckets.at(-1)!.partial, true)
    assert.equal(summary.buckets.at(-1)!.count, 1)
    for (const bucket of summary.buckets) {
      const matching = await getFeedbackAnalytics(
        { ...filters, period, bucket: bucket.start, intent: 'broken' },
        now,
      )
      assert.equal(matching.results.total, bucket.count)
    }
  }
  const recent = await getFeedbackAnalytics({ ...filters, days: 7 }, now)
  assert.equal(recent.totals.posts, 1)
  assert.equal(recent.results.total, 1)
  const empty = await getFeedbackAnalytics({ ...filters, q: 'does not exist', page: 50 }, now)
  assert.deepEqual(empty.results, { total: 0, page: 1, pageSize: 10, posts: [] })
  await assert.rejects(
    getFeedbackAnalytics({ ...filters, bucket: '2026-10-01' }, now),
    /outside the selected date range/,
  )
})

test('last seven days uses exact instants and includes current-week reports', async () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const make = await fixtures(new Date('2026-11-15T12:00:00Z'))
  for (const date of [
    '2026-11-28T11:59:59.999Z',
    '2026-11-28T12:00:00Z',
    '2026-12-05T11:59:59.999Z',
    '2026-12-05T12:00:00Z',
  ]) {
    await make({ intent: 'broken' }, { createdAt: new Date(date) })
  }
  const recent = await getFeedbackAnalytics({ ...filters, days: 7 }, now)
  assert.deepEqual(recent.range, {
    start: '2026-11-28T12:00:00.000Z',
    end: '2026-12-05T12:00:00.000Z',
  })
  assert.deepEqual(recent.totals, { posts: 2, bugs: 2, named: 0 })
  assert.equal(recent.results.total, 2)
  assert.deepEqual(
    recent.buckets.map(({ count, partial }) => ({ count, partial })),
    [
      { count: 1, partial: true },
      { count: 1, partial: true },
    ],
  )
  for (const bucket of recent.buckets) {
    const matching = await getFeedbackAnalytics(
      { ...filters, days: 7, bucket: bucket.start, intent: 'broken' },
      now,
    )
    assert.equal(matching.results.total, bucket.count)
  }
  assert.equal((await getFeedbackAnalytics({ ...filters, days: 30 }, now)).totals.posts, 3)
})

test('feedback and bug charts match their drilldowns and exclude nonpublic or out-of-range posts', async () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const make = await fixtures(new Date('2026-11-15T12:00:00Z'))
  const bug = await make({ intent: 'broken' }, { createdAt: new Date('2026-11-15T12:00:00Z') })
  const suggestion = await make(
    { intent: 'suggest' },
    { createdAt: new Date('2026-11-28T13:00:00Z') },
  )
  const question = await make(
    { intent: 'question' },
    { createdAt: new Date('2026-12-01T12:00:00Z') },
  )
  await getDatabase()
    .insert(feedbackReview)
    .values({ postId: suggestion.id, label: 'needs_action' })
  const excluded = await Promise.all([
    make({ intent: 'broken' }, { archivedAt: now }),
    make({ intent: 'suggest' }, { archivedAt: now }),
    make({ gameId: 'another-game', intent: 'broken' }),
    make({ intent: 'suggest' }, { createdAt: new Date('2026-11-05T11:59:59.999Z') }),
    make({ intent: 'broken' }, { createdAt: now }),
  ])

  for (const days of [7, 30] as const) {
    for (const period of ['week', 'month'] as const) {
      const legacy = await getFeedbackAnalytics({ ...filters, days, period }, now)
      for (const chart of ['bugs', 'feedback'] as const) {
        const summary = await getFeedbackAnalytics({ ...filters, days, period, chart }, now)
        const expected = chart === 'bugs' ? (days === 30 ? [bug] : []) : [suggestion, question]
        if (chart === 'feedback' && days === 30) expected.push(bug)
        assert.deepEqual(summary.totals, legacy.totals)
        assert.deepEqual(summary.subjects, legacy.subjects)
        if (chart === 'bugs') assert.deepEqual(summary.buckets, legacy.buckets)
        assert.equal(
          summary.buckets.reduce((sum, bucket) => sum + bucket.count, 0),
          expected.length,
        )
        const actualIds: string[] = []
        for (const bucket of summary.buckets) {
          const matching = await getFeedbackAnalytics(
            {
              ...filters,
              days,
              period,
              chart,
              bucket: bucket.start,
            },
            now,
          )
          assert.equal(matching.results.total, bucket.count)
          actualIds.push(...matching.results.posts.map((post) => post.id))
        }
        assert.deepEqual(actualIds.sort(), expected.map((post) => post.id).sort())
        assert.ok(excluded.every((post) => !JSON.stringify(summary).includes(post.id)))
        for (const privateKey of ['needs_action', 'commentsSinceResponse', 'email', 'authorId']) {
          assert.ok(!JSON.stringify(summary).includes(privateKey), privateKey)
        }
      }
    }
  }
})

test('edits update historical membership; literal search includes visible non-subject context without guessing subjects', async () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const make = await fixtures(new Date('2026-11-15T12:00:00Z'))
  const post = await make({
    topicId: 'communication',
    intent: 'broken',
    details: { reference: 'https://example.test/Druid_%' },
  })
  assert.equal((await getFeedbackAnalytics({ ...filters, q: 'Druid_%' }, now)).results.total, 1)
  assert.equal((await getFeedbackAnalytics({ ...filters, q: 'DruidX' }, now)).results.total, 0)
  assert.equal(
    (await getFeedbackAnalytics({ ...filters, subjectType: 'class', subject: 'druid' }, now))
      .results.total,
    0,
  )
  await getDatabase()
    .update(feedbackPost)
    .set({
      classification: classification({
        topicId: 'abilities',
        intent: 'adjust',
        details: { names: ['Rampage'] },
      }),
    })
    .where(eq(feedbackPost.id, post.id))
  const edited = await getFeedbackAnalytics(filters, now)
  assert.deepEqual(
    edited.subjects.map(({ key, bugs }) => ({ key, bugs })),
    [{ key: 'rampage', bugs: 0 }],
  )
  assert.deepEqual(edited.totals, { posts: 1, bugs: 0, named: 1 })
  assert.ok(edited.buckets.every((bucket) => bucket.count === 0))
  await getDatabase()
    .update(feedbackPost)
    .set({ archivedAt: now })
    .where(eq(feedbackPost.id, post.id))
  assert.deepEqual((await getFeedbackAnalytics(filters, now)).totals, {
    posts: 0,
    bugs: 0,
    named: 0,
  })
})

test('search, topic, intent and subject constrain every overview and preserve bucket-only drilldowns', async () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const make = await fixtures(new Date('2026-11-15T12:00:00Z'))
  const selected = {
    ...filters,
    q: 'crash',
    topicId: 'abilities',
    subjectType: 'class',
    subject: 'druid',
  }
  const details = { classes: 'Druid', names: ['Alpha', 'Beta'] }
  const bug = await make(
    { topicId: 'abilities', intent: 'broken', details },
    { title: 'Crash in combat' },
  )
  await make(
    { topicId: 'abilities', intent: 'suggest', details },
    { title: 'Prevent crash', createdAt: new Date('2026-12-01T12:00:00Z') },
  )
  await make({ topicId: 'abilities', intent: 'broken', details }, { title: 'Unrelated title' })
  await make({ topicId: 'items', intent: 'broken', details }, { title: 'Crash in inventory' })
  await make(
    { topicId: 'abilities', intent: 'broken', details: { classes: 'Warrior' } },
    { title: 'Crash in combat' },
  )
  const summary = await getFeedbackAnalytics(selected, now)
  assert.deepEqual(summary.totals, { posts: 2, bugs: 1, named: 2 })
  assert.deepEqual(summary.topics, [{ topicId: 'abilities', posts: 2 }])
  assert.equal(summary.subjects.find((subject) => subject.key === 'druid')?.posts, 2)
  assert.equal(summary.results.total, 2)
  assert.equal(
    summary.buckets.reduce((total, bucket) => total + bucket.count, 0),
    1,
  )
  const bucket = summary.buckets.find((entry) => entry.count === 1)!
  const narrowed = await getFeedbackAnalytics({ ...selected, bucket: bucket.start }, now)
  assert.deepEqual(narrowed.totals, summary.totals)
  assert.deepEqual(narrowed.subjects, summary.subjects)
  assert.deepEqual(narrowed.topics, summary.topics)
  assert.deepEqual(narrowed.buckets, summary.buckets)
  assert.deepEqual(
    narrowed.results.posts.map((post) => post.id),
    [bug.id],
  )
  const suggestions = await getFeedbackAnalytics(
    { ...selected, intent: 'suggest', chart: 'feedback' },
    now,
  )
  assert.deepEqual(suggestions.totals, { posts: 1, bugs: 0, named: 1 })
  assert.equal(suggestions.results.total, 1)
  assert.equal(
    suggestions.buckets.reduce((total, entry) => total + entry.count, 0),
    1,
  )
  const conflicting = await getFeedbackAnalytics(
    { ...selected, intent: 'suggest', bucket: bucket.start },
    now,
  )
  assert.deepEqual(conflicting.totals, suggestions.totals)
  assert.equal(conflicting.results.total, 0)
})

test('topic counts rank each matching post once with stable topic ties', async () => {
  const now = new Date('2026-12-05T12:00:00Z')
  const make = await fixtures(new Date('2026-11-15T12:00:00Z'))
  for (const topicId of ['items', 'abilities', 'items', 'encounters']) {
    await make({ topicId, details: { names: ['Alpha', 'Beta'] } })
  }
  const summary = await getFeedbackAnalytics(filters, now)
  assert.deepEqual(summary.topics, [
    { topicId: 'items', posts: 2 },
    { topicId: 'abilities', posts: 1 },
    { topicId: 'encounters', posts: 1 },
  ])
})

test('custom UTC dates include the final day and exclude its following midnight', async () => {
  const now = new Date('2028-03-01T12:00:00Z')
  const make = await fixtures(new Date('2028-02-29T12:00:00Z'))
  for (const date of [
    '2028-02-27T23:59:59.999Z',
    '2028-02-28T00:00:00Z',
    '2028-02-29T23:59:59.999Z',
    '2028-03-01T00:00:00Z',
    '2028-03-01T12:00:00Z',
  ]) {
    await make({ intent: 'broken' }, { createdAt: new Date(date) })
  }
  const dates = { from: '2028-02-28', to: '2028-02-29' }
  const summary = await getFeedbackAnalytics({ ...filters, ...dates }, now)
  assert.deepEqual(summary.totals, { posts: 2, bugs: 2, named: 0 })
  assert.equal(summary.results.total, 2)
  assert.equal(
    summary.buckets.reduce((total, entry) => total + entry.count, 0),
    2,
  )
  const today = await getFeedbackAnalytics({ ...filters, ...dates, to: '2028-03-01' }, now)
  assert.equal(today.range.end, now.toISOString())
  assert.equal(today.results.total, 3)
})
