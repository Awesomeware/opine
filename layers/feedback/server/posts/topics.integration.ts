import { listReviewQueue } from '../review/queue.ts'
import { eq } from 'drizzle-orm'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, test } from 'node:test'
import { eventLog } from '../../../../server/events/schema.ts'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import {
  applyMigrations,
  withMigrationDatabase,
} from '../../../../tests/helpers/migration-database.ts'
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
    const member = await createMember()
    const details = Object.fromEntries(
      topic.fields.map((field) => [field.key, field.kind === 'names' ? ['Example'] : 'Example']),
    )
    const selected = classification({ topicId: topic.id, details })
    const created = await createPost(member.user.id, { ...content, classification: selected })
    const stored = await getPost(created.id)
    assert.deepEqual(stored!.classification, selected)
    assert.equal('tags' in stored!, false)
  }
})

test('classification edits preserve omitted values and enforce ownership without catalog state', async () => {
  const member = await createMember()
  const other = await createMember()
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
  const member = await createMember()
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
  const member = await createMember()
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

test('tag migration leaves existing post content and versions untouched with no assigned tags', async () => {
  await withMigrationDatabase(async (isolated) => {
    await applyMigrations(isolated, 0, 5)
    const actorId = randomUUID()
    await isolated.query('insert into auth_user (id, name, email) values ($1, $2, $3)', [
      actorId,
      'Existing author',
      'tags-upgrade@example.test',
    ])
    await isolated.query(
      "insert into feedback_post (author_id, category_id, title, description, version) select $1, id, 'Existing post', 'Unchanged content', 3 from feedback_category limit 1",
      [actorId],
    )
    const before = (await isolated.query('select * from feedback_post')).rows
    await applyMigrations(isolated, 5, 6)
    await applyMigrations(isolated, 8, 9)
    assert.deepEqual((await isolated.query('select * from feedback_post')).rows, before)
    assert.equal((await isolated.query('select * from feedback_post_tag')).rows.length, 0)
    const tags = (await isolated.query('select id, name, icon from feedback_tag order by id')).rows
    assert.equal(tags.length, 13)
  })
})

test('icon migration preserves custom names, disabled tags, assignments and naming conflicts', async () => {
  await withMigrationDatabase(async (isolated) => {
    await applyMigrations(isolated, 0, 8)
    await isolated.query(
      "update feedback_tag set name = 'Custom gameplay', is_active = false where name = 'Gameplay'",
    )
    await isolated.query("update feedback_tag set is_active = false where name = 'UI'")
    await isolated.query("insert into feedback_tag (name) values ('Marketplace'), ('Items')")
    const actorId = randomUUID()
    await isolated.query('insert into auth_user (id, name, email) values ($1, $2, $3)', [
      actorId,
      'Existing',
      'icons@example.test',
    ])
    await isolated.query(
      "insert into feedback_post (author_id, category_id, title, description) select $1, id, 'Existing', 'Body' from feedback_category limit 1",
      [actorId],
    )
    await isolated.query(
      "insert into feedback_post_tag select p.id, t.id from feedback_post p cross join feedback_tag t where t.name in ('$$$', 'Class-specific')",
    )
    const assignments = (await isolated.query('select * from feedback_post_tag order by tag_id'))
      .rows
    await applyMigrations(isolated, 8, 9)
    assert.deepEqual(
      (await isolated.query('select * from feedback_post_tag order by tag_id')).rows,
      assignments,
    )
    const tags = (await isolated.query('select * from feedback_tag')).rows
    const custom = tags.find((tag) => tag.name === 'Custom gameplay')!
    assert.equal(custom.icon, null)
    assert.equal(custom.is_active, false)
    assert.equal(tags.find((tag) => tag.name === 'UI')!.is_active, false)
    assert.equal(tags.find((tag) => tag.name === 'UI')!.icon, '💻')
    assert.equal(tags.find((tag) => tag.name === '$$$')!.icon, '🛍️')
    assert.equal(tags.find((tag) => tag.name === 'Marketplace')!.icon, null)
    assert.equal(
      tags.find((tag) => tag.name === 'Class Specific')!.id,
      '10000000-0000-4000-8000-000000000003',
    )
    assert.equal(tags.filter((tag) => tag.name === 'Items').length, 1)
    assert.equal(tags.find((tag) => tag.name === 'Items')!.icon, null)
  })
})

test('tag separator migration preserves valid names and enforces comma and case constraints', async () => {
  await withMigrationDatabase(async (isolated) => {
    await applyMigrations(isolated, 0, 10)
    await isolated.query("insert into feedback_tag (name) values ('Combat tactics')")
    const before = (await isolated.query('select * from feedback_tag order by id')).rows

    await applyMigrations(isolated, 10, 11)

    assert.deepEqual((await isolated.query('select * from feedback_tag order by id')).rows, before)
    await assert.rejects(
      isolated.query("insert into feedback_tag (name) values ('Combat, tactics')"),
      { code: '23514', constraint: 'feedback_tag_name_valid' },
    )
    await assert.rejects(
      isolated.query(
        "update feedback_tag set name = 'Combat, tactics' where name = 'Combat tactics'",
      ),
      { code: '23514', constraint: 'feedback_tag_name_valid' },
    )
    await assert.rejects(
      isolated.query("insert into feedback_tag (name) values ('COMBAT TACTICS')"),
      { code: '23505', constraint: 'feedback_tag_name_unique' },
    )
  })
})

test('tag separator migration rejects existing comma names without changing stored data', async () => {
  await withMigrationDatabase(async (isolated) => {
    await applyMigrations(isolated, 0, 10)
    await isolated.query("insert into feedback_tag (name) values ('Combat, tactics')")
    const before = (await isolated.query('select * from feedback_tag order by id')).rows

    await isolated.query('begin')
    try {
      await assert.rejects(applyMigrations(isolated, 10, 11), {
        code: '23514',
        constraint: 'feedback_tag_name_valid',
      })
    } finally {
      await isolated.query('rollback')
    }

    assert.deepEqual((await isolated.query('select * from feedback_tag order by id')).rows, before)
  })
})
