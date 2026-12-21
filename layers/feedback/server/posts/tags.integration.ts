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
import { feedbackPost, feedbackTag } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { createPost } from './creation.ts'
import { editPost } from './editing.ts'
import { getPost, listPosts } from './queries.ts'
import { createTag, defaultFeedbackTags, listTags, updateTag } from './tags.ts'
assert.ok(process.env.OPINE_TEST_DATABASE_URL)
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
after(closeDatabase)
afterEach(async () => {
  await getDatabase().delete(feedbackPost)
  await getDatabase().delete(eventLog)
  await getDatabase().delete(user)
  await getDatabase().delete(feedbackTag)
  await getDatabase().insert(feedbackTag).values(defaultFeedbackTags)
})
const status = (code: number) => (error: unknown) =>
  error instanceof FeedbackWriteError && error.statusCode === code
const metadata = {
  description: 'A topic',
  group: 'experience',
  templateKey: 'none',
  templateVersion: 1,
}
const content = { title: 'Topic feedback', description: 'Feedback body' }
function classification(primary = defaultFeedbackTags[12]!) {
  return {
    primaryTopicId: primary.id,
    intent: 'experience' as const,
    templateKey: primary.templateKey,
    templateVersion: primary.templateVersion,
    details: {},
  }
}
test('topic catalog seeds metadata, rejects duplicate names, and retains administrator versions', async () => {
  const tags = await listTags()
  assert.equal(tags.length, 17)
  assert.deepEqual(
    tags.map((tag) => tag.id).sort(),
    Array.from(
      { length: 17 },
      (_, index) => `10000000-0000-4000-8000-${String(index + 2).padStart(12, '0')}`,
    ),
  )
  assert.equal(
    tags.find((tag) => tag.templateKey === 'abilities')?.name,
    'Classes, builds, spells and abilities',
  )
  assert.ok(!tags.some((tag) => tag.templateKey === 'classes'))
  for (const topic of defaultFeedbackTags)
    assert.ok(tags.some((row) => row.id === topic.id && row.templateKey === topic.templateKey))
  const admin = await createMember({ roles: ['administrator'] })
  const created = await createTag({ ...metadata, name: 'New', icon: '🎮' }, admin.user.id)
  await assert.rejects(createTag({ ...metadata, name: 'new' }, null), status(409))
  const unchanged = { ...metadata, name: 'New', isActive: true, version: 1 }
  assert.deepEqual(await updateTag(created.id, unchanged, null), created)
  const updated = await updateTag(
    created.id,
    { ...unchanged, name: 'Renamed', icon: null, isActive: false },
    admin.user.id,
  )
  assert.equal(updated.version, 2)
  await assert.rejects(updateTag(created.id, unchanged, null), status(409))
  const events = await getDatabase().select().from(eventLog)
  assert.equal(events.length, 2)
  assert.ok(events.every((event) => event.actorId === admin.user.id))
})
test('classification saves atomically, preserves omitted edits, and retains disabled primary assignments', async () => {
  const member = await createMember()
  const other = await createMember()
  const primary = defaultFeedbackTags[0]!
  const related = defaultFeedbackTags[1]!
  const selected = classification(primary)
  const post = await createPost(member.user.id, { ...content, classification: selected })
  assert.deepEqual(
    (await getPost(post.id))!.tags.map((tag) => tag.id),
    [primary.id],
  )
  await updateTag(primary.id, { ...primary, name: 'Renamed', isActive: false, version: 1 }, null)
  assert.equal((await listPosts({ topics: [primary.id] })).posts[0]?.id, post.id)
  assert.equal(
    (await editPost(member.user.id, post.id, { ...content, classification: selected })).post
      .editedAt,
    null,
  )
  await editPost(member.user.id, post.id, { ...content, title: 'Updated' })
  assert.deepEqual((await getPost(post.id))!.classification, selected)
  await assert.rejects(
    createPost(other.user.id, { ...content, classification: selected }),
    status(400),
  )
  await assert.rejects(
    editPost(other.user.id, post.id, { ...content, classification: classification() }),
    status(403),
  )
  await updateTag(related.id, { ...related, isActive: false, version: 1 }, null)
  await assert.rejects(
    editPost(member.user.id, post.id, {
      ...content,
      title: 'Must roll back',
      classification: classification(related),
    }),
    status(400),
  )
  assert.equal((await getPost(post.id))!.title, 'Updated')
  const replaced = await editPost(member.user.id, post.id, {
    ...content,
    classification: classification(),
  })
  assert.deepEqual(
    replaced.post.tags.map((tag) => tag.id),
    [classification().primaryTopicId],
  )
  assert.ok(replaced.post.editedAt)
  const event = (
    await getDatabase().select().from(eventLog).where(eq(eventLog.eventType, 'post.edited'))
  ).at(-1)!
  assert.ok(JSON.stringify(event.details).includes('classification'))
  assert.ok(!JSON.stringify(event.details).includes('Feedback body'))
})
test('catalog reassignment conflicts for new assignments but stored templates remain editable', async () => {
  const member = await createMember()
  const other = await createMember()
  const primary = defaultFeedbackTags[0]!
  const selected = { ...classification(primary), details: { names: ['Fireball'] } }
  const post = await createPost(member.user.id, { ...content, classification: selected })
  await updateTag(primary.id, { ...primary, templateKey: 'none', isActive: true, version: 1 }, null)
  await assert.rejects(
    createPost(other.user.id, { ...content, classification: selected }),
    (error: unknown) =>
      status(409)(error) && (error as FeedbackWriteError).code === 'topic_template_changed',
  )
  const edited = await editPost(member.user.id, post.id, {
    ...content,
    classification: { ...selected, details: { names: ['Icebolt'] } },
  })
  assert.equal(edited.post.classification.templateKey, 'abilities')
  assert.deepEqual(edited.post.classification.details, { names: ['Icebolt'] })
  await assert.rejects(
    editPost(member.user.id, post.id, {
      ...content,
      classification: { ...selected, templateKey: 'none', details: {} },
    }),
    status(409),
  )
})
test('template reassignment racing submission either preserves the displayed template or conflicts atomically', async () => {
  const member = await createMember()
  const primary = defaultFeedbackTags[0]!
  const selected = { ...classification(primary), details: { names: ['Fireball'] } }
  const [creation, reassignment] = await Promise.allSettled([
    createPost(member.user.id, { ...content, classification: selected }),
    updateTag(primary.id, { ...primary, templateKey: 'none', isActive: true, version: 1 }, null),
  ])
  assert.equal(reassignment.status, 'fulfilled')
  const posts = await getDatabase().select().from(feedbackPost)
  if (creation.status === 'rejected') {
    assert.ok(status(409)(creation.reason))
    assert.equal((creation.reason as FeedbackWriteError).code, 'topic_template_changed')
    assert.equal(posts.length, 0)
    assert.equal(
      (await getDatabase().select().from(eventLog).where(eq(eventLog.actorId, member.user.id)))
        .length,
      0,
    )
  } else {
    assert.equal(posts.length, 1)
    const saved = await getPost(creation.value.id)
    assert.deepEqual(saved!.classification, selected)
    assert.equal(saved!.tags[0]!.templateKey, 'none')
    assert.deepEqual(
      (await editPost(member.user.id, creation.value.id, { ...content, classification: selected }))
        .post.classification,
      selected,
    )
  }
})

test('topic disable and assignment serialize', async () => {
  const member = await createMember()
  const primary = defaultFeedbackTags[0]!
  const [creation, disabling] = await Promise.allSettled([
    createPost(member.user.id, { ...content, classification: classification(primary) }),
    updateTag(primary.id, { ...primary, isActive: false, version: 1 }, null),
  ])
  assert.equal(disabling.status, 'fulfilled')
  if (creation.status === 'rejected') assert.ok(status(400)(creation.reason))
  else assert.equal((await getPost(creation.value.id))!.tags[0]!.isActive, false)
})
test('context search and topic/intent filters combine before pagination for public and manager reads', async () => {
  const member = await createMember()
  const primary = defaultFeedbackTags[0]!
  const selected = {
    ...classification(primary),
    intent: 'adjust' as const,
    details: { names: ['Fire%_ball', 'Quote"Slash\\Name'] },
  }
  const post = await createPost(member.user.id, { ...content, classification: selected })
  assert.deepEqual(
    (await listPosts({ q: 'fire%_ball', topics: [primary.id], intents: ['adjust'] })).posts.map(
      (row) => row.id,
    ),
    [post.id],
  )
  assert.equal((await listPosts({ q: 'fire%_ball', intents: ['broken'] })).posts.length, 0)
  assert.equal((await listPosts({ q: 'fireXXball' })).posts.length, 0)
  assert.equal((await listPosts({ q: 'Quote"Slash\\Name' })).posts.length, 1)
  assert.deepEqual(
    (
      await listReviewQueue({ q: 'fire%_ball', topics: [primary.id], intents: ['adjust'] })
    ).posts.map((row) => row.id),
    [post.id],
  )
  assert.equal((await listReviewQueue({ q: 'fire%_ball', intents: ['broken'] })).posts.length, 0)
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
