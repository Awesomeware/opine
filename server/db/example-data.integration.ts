import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { testId } from '../../tests/helpers/test-data.ts'
import { after, afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { eq, getTableName, is, sql } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import { Client } from 'pg'
import { createMember } from '../../layers/auth/tests/fixtures.ts'
import { createFeedbackPost } from '../../layers/feedback/tests/fixtures.ts'
import { getTopic, selectedGame } from '../../layers/feedback/shared/games/index.ts'
import { classification } from '../../layers/feedback/tests/fixtures.ts'
import { seedExampleData } from '../../layers/feedback/server/example-data.ts'
import { listReviewQueue } from '../../layers/feedback/server/review/queue.ts'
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

test('concurrent example seeding is additive and preserves local edits without adding credentials', async () => {
  const database = getDatabase()
  const member = await createMember({
    seed: 'example-data:concurrent-example-seeding-is:member',
    roles: ['administrator'],
  })
  const post = await createFeedbackPost({ authorId: member.user.id })
  const existing = await contents()
  const existingAccounts = await database.select().from(schema.account)
  const existingSessions = await database.select().from(schema.session)
  const results = await Promise.all(Array.from({ length: 3 }, () => seedExampleData()))
  const inserted = results.reduce((total, result) => total + result.createdPosts, 0)
  const posts = await database.select().from(schema.feedbackPost)
  assert.ok(inserted > 0)
  assert.equal(posts.length, inserted + 1)
  const comments = await database.select().from(schema.feedbackComment)
  const sampleUsers = (await database.select().from(schema.user)).filter(
    (row) => row.id !== member.user.id,
  )
  assert.ok(sampleUsers.length > 0)
  assert.ok(sampleUsers.every((row) => row.email.endsWith('.invalid')))
  assert.deepEqual(await database.select().from(schema.account), existingAccounts)
  assert.deepEqual(await database.select().from(schema.session), existingSessions)
  const afterSeed = await contents()
  for (const original of existing) {
    const current = afterSeed.find((entry) => entry.table === original.table)!
    for (const row of original.rows)
      assert.ok(current.rows.some((value) => JSON.stringify(value) === JSON.stringify(row)))
  }
  await database
    .update(schema.feedbackPost)
    .set({
      title: 'Keep my example edit',
      classification: classification({
        topicId: 'items',
        details: { names: ['Player-selected item'] },
      }),
    })
    .where(eq(schema.feedbackPost.id, posts.find((row) => row.id !== post.id)!.id))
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

test('examples use valid classifications and past activity', async () => {
  await seedExampleData({ localDemo: true })
  const database = getDatabase()
  const posts = await database.select().from(schema.feedbackPost)
  for (const post of posts) {
    const classification = post.classification
    assert.equal(validateClassification(classification).success, true, post.title)
    const topic = getTopic(classification.topicId)
    assert.ok(topic)
    assert.equal(classification.gameId, selectedGame.id)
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

test('reset requires the exact database name, clears app data, and preserves unrelated tables', async () => {
  const database = getDatabase()
  await seedExampleData()
  const member = await createMember({
    seed: 'example-data:reset-requires-the-exact:member',
    roles: ['administrator', 'community-manager'],
  })
  await database.insert(schema.verification).values({
    id: testId('reset:verification'),
    identifier: 'test',
    value: 'secret',
    expiresAt: new Date(Date.now() + 60_000),
  })
  await database
    .insert(schema.rateLimit)
    .values({ id: testId('reset:rate-limit'), key: 'test', count: 4, lastRequest: Date.now() })
  const original = await contents()
  for (const args of [
    ['reset'],
    ['reset', '--confirm', `${databaseName}_wrong`],
    ['reset', '--confirm', databaseName, 'unexpected'],
  ]) {
    const result = await cli(args)
    assert.equal(result.code, 1, result.output)
    assert.deepEqual(await contents(), original)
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
    assert.deepEqual((await database.execute(sql`select * from opine_unrelated_data`)).rows, [
      { value: 'keep me' },
    ])
    const seeded = await cli(['seed'])
    assert.equal(seeded.code, 0, seeded.output)
    assert.ok((await database.select().from(schema.feedbackPost)).length > 0)
  } finally {
    await database.execute(sql`drop table opine_unrelated_data`)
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
    assert.ok(
      (await fresh.query('select count(*)::int as count from feedback_post')).rows[0].count > 0,
    )
  } finally {
    if (connected) await fresh.end()
    if (created) await control.query(`drop database "${name}"`)
    await control.end()
  }
})

test('local demo seeding preserves later moderation and role changes', async () => {
  await seedExampleData()
  assert.ok((await seedExampleData({ localDemo: true })).createdPosts > 0)
  const database = getDatabase()
  const queue = await listReviewQueue({ queue: 'needs_action' })
  assert.ok(queue.posts.length > 0)
  const locked = (await database.select().from(schema.feedbackPost)).find((post) => post.lockedAt)
  assert.ok(locked)
  const before = await contents()
  assert.deepEqual(await seedExampleData({ localDemo: true }), { createdPosts: 0 })
  assert.deepEqual(await contents(), before)

  await database
    .update(schema.feedbackPost)
    .set({ archivedAt: new Date() })
    .where(eq(schema.feedbackPost.id, queue.posts[0]!.id))
  await database
    .update(schema.feedbackPost)
    .set({ lockedAt: null })
    .where(eq(schema.feedbackPost.id, locked.id))
  await database.delete(schema.userRole).where(eq(schema.userRole.role, 'community-manager'))
  const expected = await contents()
  await seedExampleData({ localDemo: true })
  assert.deepEqual(await contents(), expected)
})

test('local moderation seeding preserves lifted and expired restrictions', async () => {
  await seedExampleData({ localDemo: true })
  const database = getDatabase()
  const restrictions = await database.select().from(schema.postingRestriction)
  const banned = restrictions.find((row) => row.kind === 'ban')
  const timeout = restrictions.find((row) => row.kind === 'timeout')
  assert.ok(banned)
  assert.ok(timeout?.expiresAt && timeout.expiresAt.getTime() > Date.now())

  await database
    .update(schema.postingRestriction)
    .set({ kind: null, expiresAt: null, version: banned.version + 1 })
    .where(eq(schema.postingRestriction.userId, banned.userId))
  await database
    .update(schema.postingRestriction)
    .set({ expiresAt: new Date('2020-01-01T00:00:00Z') })
    .where(eq(schema.postingRestriction.userId, timeout.userId))
  const expected = await contents()
  assert.deepEqual(await seedExampleData({ localDemo: true }), { createdPosts: 0 })
  assert.deepEqual(await contents(), expected)
})
