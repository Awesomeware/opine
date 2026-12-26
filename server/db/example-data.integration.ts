import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { after, afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { eq, getTableName, is, sql } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import { Client } from 'pg'
import { createMember } from '../../layers/auth/tests/fixtures.ts'
import { createFeedbackPost } from '../../layers/feedback/tests/fixtures.ts'
import { getTopic, selectedGame } from '../../layers/feedback/shared/games/index.ts'
import { classification } from '../../layers/feedback/tests/fixtures.ts'
import {
  examplePostIds,
  localDemoPostIds,
  seedExampleData,
} from '../../layers/feedback/server/example-data.ts'
import { listReviewQueue } from '../../layers/feedback/server/review/queue.ts'
import { getOutcome } from '../../layers/feedback/server/review/outcome.ts'
import { listDiscussion } from '../../layers/feedback/server/discussion/feed.ts'
import { contributionTypes } from '../../layers/feedback/shared/discussion/contribution-types.ts'
import { validateClassification } from '../../layers/feedback/shared/posts/classification.ts'
import { closeDatabase, getDatabase } from './index.ts'
import { resetDatabase } from './maintenance.ts'
import * as schema from './schema.ts'

const databaseUrl = process.env.OPINE_TEST_DATABASE_URL
assert.ok(databaseUrl, 'Run integration tests with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, databaseUrl)
const databaseName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1))
const root = fileURLToPath(new URL('../../', import.meta.url))
const tables = Object.values(schema).filter((value) => is(value, PgTable))
after(closeDatabase)
afterEach(() => resetDatabase(databaseName))

async function cli(args: string[], url = databaseUrl) {
  const child = spawn(process.execPath, ['scripts/database.ts', ...args], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: url },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout.on('data', (chunk: Buffer) => {
    output += chunk.toString()
  })
  child.stderr.on('data', (chunk: Buffer) => {
    output += chunk.toString()
  })
  const code = await new Promise<number | null>((resolve, reject) => {
    child.on('error', reject)
    child.on('close', resolve)
  })
  assert.ok(!output.includes(url!), 'CLI must not expose database credentials.')
  return { code, output }
}

async function contents() {
  const database = getDatabase()
  return Promise.all(
    tables.map(async (table) => ({
      table: getTableName(table),
      rows: (
        await database.execute(
          sql`select to_jsonb(row) as value from ${table} row order by to_jsonb(row)::text`,
        )
      ).rows,
    })),
  )
}

async function history() {
  return (await getDatabase().execute(sql`select * from drizzle.__drizzle_migrations order by id`))
    .rows
}

test('concurrent example seeding is additive, repeatable, and presents real discussion outcomes', async () => {
  const database = getDatabase()
  const member = await createMember({ roles: ['administrator'] })
  const post = await createFeedbackPost({ authorId: member.user.id })
  const existing = await contents()
  const results = await Promise.all(Array.from({ length: 3 }, () => seedExampleData()))
  assert.equal(
    results.reduce((total, result) => total + result.createdPosts, 0),
    7,
  )
  assert.equal((await database.select().from(schema.feedbackPost)).length, 8)
  const comments = await database.select().from(schema.feedbackComment)
  assert.deepEqual(
    new Set(comments.map((comment) => comment.type)),
    new Set([...contributionTypes, 'discussion']),
  )
  const responses = await database.select().from(schema.feedbackOfficialResponse)
  assert.equal(responses.length, 3)
  assert.ok((await database.select().from(schema.feedbackFollow)).length >= 3)
  assert.ok((await database.select().from(schema.feedbackNotification)).length > 0)
  for (const id of examplePostIds) {
    const outcome = await getOutcome(id)
    assert.ok(outcome)
    const discussion = await listDiscussion(id)
    assert.ok(discussion.entries.some((entry) => entry.kind === 'comment'))
    const official = responses.filter((response) => response.postId === id)
    assert.equal((await listDiscussion(id, { type: 'team' })).entries.length, official.length)
    if (official.length) {
      assert.ok(outcome.latestResponse)
      const chronological = official.toSorted(
        (left, right) => left.createdAt.getTime() - right.createdAt.getTime(),
      )
      assert.equal(outcome.latestResponse.id, chronological.at(-1)!.id)
    }
  }
  const sampleUsers = (await database.select().from(schema.user)).filter(
    (row) => row.id !== member.user.id,
  )
  assert.ok(sampleUsers.length > 0)
  assert.deepEqual(sampleUsers.map((row) => row.name).sort(), ['Alex', 'Morgan', 'Riley', 'Sam'])
  assert.ok(sampleUsers.every((row) => row.email.endsWith('.invalid')))
  for (const table of [schema.account, schema.session]) {
    const credentials = await database.select().from(table)
    assert.equal(credentials.length, 1)
    assert.equal(credentials[0]!.userId, member.user.id)
  }
  const afterSeed = await contents()
  for (const original of existing) {
    const current = afterSeed.find((entry) => entry.table === original.table)!
    for (const row of original.rows)
      assert.ok(current.rows.some((value) => JSON.stringify(value) === JSON.stringify(row)))
  }
  await database
    .update(schema.feedbackPost)
    .set({ title: 'Keep my example edit' })
    .where(eq(schema.feedbackPost.id, examplePostIds[0]!))
  await database
    .update(schema.feedbackComment)
    .set({ body: 'Keep my comment edit' })
    .where(eq(schema.feedbackComment.id, comments[0]!.id))
  const edited = await contents()
  assert.deepEqual(await seedExampleData(), { createdPosts: 0 })
  assert.deepEqual(await contents(), edited)
  assert.deepEqual(
    (
      await database.select().from(schema.feedbackPost).where(eq(schema.feedbackPost.id, post.id))
    )[0],
    post,
  )
})

test('examples classify the player scenarios with contextual details and past activity', async () => {
  await seedExampleData({ localDemo: true })
  const database = getDatabase()
  const posts = await database.select().from(schema.feedbackPost)
  const expectedScenarios = [
    { title: /druid.*(HoT|heal)/i, intent: 'broken' },
    { title: /Thrash/i, intent: 'broken' },
    { title: /melee.*cap/i, intent: 'adjust' },
    { title: /PoH/i, intent: 'adjust' },
    { title: /Checkmate/i, intent: 'adjust' },
    { title: /Harm Touch/i, intent: 'adjust' },
    { title: /Rampage/i, intent: 'broken' },
  ]
  assert.equal(examplePostIds.length, expectedScenarios.length)
  for (const [index, scenario] of expectedScenarios.entries()) {
    const post = posts.find((row) => row.id === examplePostIds[index])
    assert.ok(post)
    assert.match(post.title, scenario.title)
    assert.equal(post.classification.intent, scenario.intent)
  }
  for (const post of posts) {
    assert.ok(!post.title.startsWith('[Example] '))
    const classification = post.classification
    assert.equal(validateClassification(classification).success, true, post.title)
    const topic = getTopic(classification.topicId)
    assert.ok(topic)
    assert.equal(classification.gameId, selectedGame.id)
    if (post.id === examplePostIds[2]) {
      // Broad melee feedback does not name a particular class from the catalog.
      assert.deepEqual(classification.details, {})
    } else if (examplePostIds.some((id) => id === post.id)) {
      assert.ok(Object.keys(classification.details).length > 0, post.title)
    }
    assert.equal('relatedTopicIds' in classification, false)
    assert.equal('desiredImprovement' in post, false)
    assert.equal('reproduction' in classification.details, false)
  }
  const comments = await database.select().from(schema.feedbackComment)
  const responses = await database.select().from(schema.feedbackOfficialResponse)
  const now = Date.now()
  for (const row of [...posts, ...comments, ...responses]) {
    assert.ok(row.createdAt.getTime() <= now, `${row.id} must not appear in the future`)
  }
  for (const post of posts) {
    assert.ok(post.updatedAt.getTime() <= now, `${post.id} must not have future activity`)
    assert.ok(post.updatedAt >= post.createdAt)
  }
})

test('example reseeding preserves authors’ changed topic and details', async () => {
  const database = getDatabase()
  await seedExampleData()
  const replacement = classification({
    topicId: 'items',
    details: { names: ['Player-selected item'], classes: 'Druid' },
  })
  await database
    .update(schema.feedbackPost)
    .set({ classification: replacement })
    .where(eq(schema.feedbackPost.id, examplePostIds[3]))
  const before = await contents()
  assert.deepEqual(await seedExampleData(), { createdPosts: 0 })
  assert.deepEqual(await contents(), before)
  const [post] = await database
    .select()
    .from(schema.feedbackPost)
    .where(eq(schema.feedbackPost.id, examplePostIds[3]))
  assert.deepEqual(post!.classification, replacement)
})

test('reset requires the exact database name, clears all app data, and preserves migrations and unrelated tables', async () => {
  const database = getDatabase()
  await seedExampleData()
  const member = await createMember({ roles: ['administrator', 'community-manager'] })
  await database.insert(schema.verification).values({
    id: randomUUID(),
    identifier: 'test',
    value: 'secret',
    expiresAt: new Date(Date.now() + 60_000),
  })
  await database
    .insert(schema.rateLimit)
    .values({ id: randomUUID(), key: 'test', count: 4, lastRequest: Date.now() })
  const original = await contents()
  const migrations = await history()
  for (const args of [
    ['reset'],
    ['reset', '--confirm', `${databaseName}_wrong`],
    ['reset', '--confirm', databaseName, 'unexpected'],
  ]) {
    const result = await cli(args)
    assert.equal(result.code, 1, result.output)
    assert.deepEqual(await contents(), original)
    assert.deepEqual(await history(), migrations)
  }
  await assert.rejects(resetDatabase(`${databaseName}_wrong`))
  assert.deepEqual(await contents(), original)
  await database.execute(
    sql`create table opine_external_reference (user_id text references auth_user(id))`,
  )
  try {
    await database.execute(sql`insert into opine_external_reference values (${member.user.id})`)
    const refused = await cli(['reset', '--confirm', databaseName])
    assert.equal(refused.code, 1, refused.output)
    assert.deepEqual(await contents(), original)
    assert.deepEqual(await history(), migrations)
    assert.deepEqual((await database.execute(sql`select * from opine_external_reference`)).rows, [
      { user_id: member.user.id },
    ])
  } finally {
    await database.execute(sql`drop table opine_external_reference`)
  }
  await database.execute(sql`create table opine_unrelated_data (value text not null)`)
  try {
    await database.execute(sql`insert into opine_unrelated_data values ('keep me')`)
    const result = await cli(['reset', '--confirm', databaseName])
    assert.equal(result.code, 0, result.output)
    for (const table of tables) {
      assert.equal((await database.select().from(table)).length, 0, getTableName(table))
    }
    assert.deepEqual(await history(), migrations)
    assert.deepEqual((await database.execute(sql`select * from opine_unrelated_data`)).rows, [
      { value: 'keep me' },
    ])
    const seeded = await cli(['seed'])
    assert.equal(seeded.code, 0, seeded.output)
    assert.equal((await database.select().from(schema.feedbackPost)).length, 7)
    assert.deepEqual(await history(), migrations)
  } finally {
    await database.execute(sql`drop table opine_unrelated_data`)
  }
})

test('operator reset clears retired topic tables before an older-schema upgrade without cascading', async () => {
  const database = getDatabase()
  const member = await createMember()
  const post = await createFeedbackPost({ authorId: member.user.id })
  await database.execute(sql`create table feedback_tag (id uuid primary key)`)
  try {
    await database.execute(sql`create table feedback_post_tag (
      post_id uuid references feedback_post(id), tag_id uuid references feedback_tag(id)
    )`)
    try {
      const tagId = randomUUID()
      await database.execute(sql`insert into feedback_tag values (${tagId})`)
      await database.execute(sql`insert into feedback_post_tag values (${post.id}, ${tagId})`)
      await resetDatabase(databaseName)
      for (const name of ['feedback_post', 'feedback_post_tag', 'feedback_tag']) {
        const result = await database.execute(
          sql`select count(*)::int as count from ${sql.identifier(name)}`,
        )
        assert.equal(result.rows[0]!.count, 0, name)
      }
    } finally {
      await database.execute(sql`drop table feedback_post_tag`)
    }
  } finally {
    await database.execute(sql`drop table feedback_tag`)
  }
})

test('CLI seed migrates a fresh database while invalid or unconfirmed commands leave it untouched', async () => {
  const name = `opine_seed_${randomUUID().replaceAll('-', '')}`
  const control = new Client({ connectionString: databaseUrl })
  await control.connect()
  const freshUrl = new URL(databaseUrl)
  freshUrl.pathname = `/${name}`
  const fresh = new Client({ connectionString: freshUrl.toString() })
  let created = false
  let connected = false
  try {
    await control.query(`create database "${name}"`)
    created = true
    await fresh.connect()
    connected = true
    for (const args of [
      [],
      ['unknown'],
      ['seed', 'unexpected'],
      ['seed', '--local', 'unexpected'],
      ['seed', '--unknown'],
      ['reset'],
      ['reset', '--confirm', 'wrong'],
    ]) {
      const result = await cli(args, freshUrl.toString())
      assert.equal(result.code, 1, result.output)
      assert.equal(
        (
          await fresh.query(
            "select count(*)::int as count from information_schema.tables where table_schema in ('public', 'drizzle')",
          )
        ).rows[0].count,
        0,
      )
    }
    const reset = await cli(['reset', '--confirm', name], freshUrl.toString())
    assert.equal(reset.code, 0, reset.output)
    assert.equal(
      (await fresh.query('select count(*)::int as count from feedback_post')).rows[0].count,
      0,
    )
    const seeded = await cli(['seed'], freshUrl.toString())
    assert.equal(seeded.code, 0, seeded.output)
    assert.equal(
      (await fresh.query('select count(*)::int as count from feedback_post')).rows[0].count,
      7,
    )
    assert.ok(
      (await fresh.query('select count(*)::int as count from drizzle.__drizzle_migrations')).rows[0]
        .count > 0,
    )
  } finally {
    if (connected) await fresh.end()
    if (created) await control.query(`drop database "${name}"`)
    await control.end()
  }
})

test('local demo adds populated manager queues and preserves later moderation and role changes', async () => {
  await seedExampleData()
  assert.deepEqual(await seedExampleData({ localDemo: true }), { createdPosts: 7 })
  const initial = await listReviewQueue()
  assert.ok(initial.posts.some((post) => post.id === localDemoPostIds[0]))
  const followUp = await listReviewQueue({ queue: 'needs_action' })
  assert.ok(followUp.posts.some((post) => post.id === localDemoPostIds[1]))
  assert.ok(!followUp.posts.some((post) => post.id === localDemoPostIds[0]))
  const [locked] = await getDatabase()
    .select()
    .from(schema.feedbackPost)
    .where(eq(schema.feedbackPost.id, localDemoPostIds[2]))
  assert.ok(locked?.lockedAt)
  const before = await contents()
  assert.deepEqual(await seedExampleData({ localDemo: true }), { createdPosts: 0 })
  assert.deepEqual(await contents(), before)
  await getDatabase()
    .update(schema.feedbackPost)
    .set({ archivedAt: new Date() })
    .where(eq(schema.feedbackPost.id, localDemoPostIds[0]))
  await getDatabase()
    .update(schema.feedbackPost)
    .set({ lockedAt: null })
    .where(eq(schema.feedbackPost.id, localDemoPostIds[2]))
  await getDatabase()
    .delete(schema.userRole)
    .where(eq(schema.userRole.userId, 'opine-example-morgan'))
  const changed = await contents()
  await seedExampleData({ localDemo: true })
  assert.deepEqual(await contents(), changed)
})

test('local moderation examples preserve hidden content and do not reapply restrictions on reseed', async () => {
  const { moderationDemoUsers, moderationDemoPostIds, moderationDemoCommentId } =
    await import('../../layers/feedback/server/example-moderation.ts')
  await seedExampleData({ localDemo: true })
  const database = getDatabase()
  const restrictions = await database.select().from(schema.postingRestriction)
  assert.equal(restrictions.filter((row) => row.kind === 'ban').length, 2)
  const timeout = restrictions.find((row) => row.userId === moderationDemoUsers[2].id)!
  assert.equal(timeout.kind, 'timeout')
  assert.ok(timeout.expiresAt!.getTime() > Date.now() + 6 * 24 * 60 * 60 * 1000)
  for (const id of moderationDemoPostIds.slice(0, 2)) {
    const [post] = await database
      .select()
      .from(schema.feedbackPost)
      .where(eq(schema.feedbackPost.id, id))
    assert.ok(post?.archivedAt)
    assert.ok(post.description.includes('original text'))
    await assert.rejects(getOutcome(id), /Feedback not found/)
  }
  const [comment] = await database
    .select()
    .from(schema.feedbackComment)
    .where(eq(schema.feedbackComment.id, moderationDemoCommentId))
  assert.ok(comment?.archivedAt)
  assert.ok(comment.body.includes('archived off-topic'))
  const feed = await listDiscussion(moderationDemoPostIds[3], { type: 'discussion' })
  assert.equal(
    feed.entries.some(
      (entry) => entry.kind === 'comment' && entry.comment.id === moderationDemoCommentId,
    ),
    false,
  )
  await database
    .update(schema.postingRestriction)
    .set({ kind: null, expiresAt: null, version: 2 })
    .where(eq(schema.postingRestriction.userId, moderationDemoUsers[0].id))
  await database
    .update(schema.postingRestriction)
    .set({ expiresAt: new Date('2020-01-01T00:00:00Z') })
    .where(eq(schema.postingRestriction.userId, moderationDemoUsers[2].id))
  const before = await contents()
  assert.deepEqual(await seedExampleData({ localDemo: true }), { createdPosts: 0 })
  assert.deepEqual(await contents(), before)
})
