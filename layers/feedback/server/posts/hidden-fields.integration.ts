import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import type { Client } from 'pg'
import {
  applyMigrations,
  withMigrationDatabase,
} from '../../../../tests/helpers/migration-database.ts'

const primaryId = '10000000-0000-4000-8000-000000000002'
const relatedIds = ['10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004']

async function snapshot(database: Client, table: string) {
  return (await database.query(`select * from ${table} order by 1, 2`)).rows
}

const templates = [
  { key: 'none', kept: {}, retired: {} },
  { key: 'classes', kept: { classes: 'Mage' }, retired: { level: '20' } },
  {
    key: 'abilities',
    kept: { classes: 'Mage', names: ['Fireball'] },
    retired: { rank: 'II', level: '20' },
  },
  { key: 'items', kept: { names: ['Staff'], classes: 'Mage' }, retired: { source: 'Quest' } },
  {
    key: 'encounters',
    kept: { names: ['Dragon'], zone: 'Forest' },
    retired: { level: '20', aspect: 'Drops' },
  },
  { key: 'quests', kept: { names: ['Rescue'], zone: 'Forest' }, retired: { stage: 'Final' } },
  {
    key: 'progression',
    kept: {},
    retired: { system: 'Levels', stage: '20', activity: 'Questing' },
  },
  { key: 'economy', kept: { names: ['Gold'] }, retired: { activity: 'Trade', aspect: 'Pricing' } },
  { key: 'social', kept: {}, retired: { activity: 'Grouping', level: '20' } },
  {
    key: 'events',
    kept: { names: ['Festival'] },
    retired: { date: 'Yesterday', activity: 'Dancing' },
  },
  { key: 'interface', kept: { feature: 'Map' }, retired: { input: 'Mouse', obstacle: 'Size' } },
  {
    key: 'accessibility',
    kept: { feature: 'Chat' },
    retired: { obstacle: 'Contrast', input: 'Keyboard' },
  },
  {
    key: 'performance',
    kept: {},
    retired: { symptom: 'Lag', activity: 'Combat', frequency: 'Often' },
  },
  { key: 'presentation', kept: { names: ['Forest'] }, retired: { aspect: 'Visuals' } },
  {
    key: 'communication',
    kept: { reference: 'https://example.test/news' },
    retired: { channel: 'News', date: 'Today' },
  },
  {
    key: 'pricing',
    kept: { product: 'Expansion' },
    retired: { context: 'Expansion', price: '10' },
  },
  {
    key: 'service',
    kept: {},
    retired: { channel: 'Email', date: 'Today', aspect: 'Response time', experience: 'Slow' },
  },
  {
    key: 'enforcement',
    kept: { reference: 'https://example.test/policy' },
    retired: { policy: 'Conduct', activity: 'Chat' },
  },
]

test('hidden field upgrade discards retired values for every template and archived posts', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 21)
    await database.query(
      "insert into auth_user(id,name,email) values ('retire-upgrade','Author','retire@example.test')",
    )
    const posts = []
    for (const [index, template] of templates.entries()) {
      const classification = {
        primaryTopicId: primaryId,
        relatedTopicIds: relatedIds,
        intent: 'broken',
        templateKey: template.key,
        templateVersion: 1,
        details: {
          ...template.kept,
          ...template.retired,
          reproduction: 'Follow these steps',
          gameVersion: '1.2',
          platform: 'Linux',
        },
      }
      const {
        rows: [post],
      } = await database.query(
        `insert into feedback_post(public_id,author_id,title,description,desired_improvement,classification,edited_at,locked_at,archived_at)
         values ($1,'retire-upgrade','Keep title','Keep description','Discard suggestion',$2,
           '2026-01-02T03:04:05Z','2026-01-03T03:04:05Z',$3) returning *`,
        [
          `RetirePost${String(index).padStart(2, '0')}`,
          classification,
          index % 2 ? '2026-01-04T03:04:05Z' : null,
        ],
      )
      posts.push(post)
      for (const topicId of [primaryId, ...relatedIds]) {
        await database.query('insert into feedback_post_tag(post_id,tag_id) values ($1,$2)', [
          post.id,
          topicId,
        ])
      }
    }
    await database.query(
      "insert into feedback_comment(public_id,post_id,author_id,body,type) values ('RetireRemark',$1,'retire-upgrade','Keep discussion','discussion')",
      [posts[0].id],
    )
    await database.query(
      "insert into feedback_follow(post_id,user_id) values ($1,'retire-upgrade')",
      [posts[0].id],
    )
    await database.query(
      "insert into event_log(event_type,actor_id,details) values ('post.created','retire-upgrade',$1)",
      [{ postId: posts[0].id }],
    )
    const unrelated = [
      'auth_user',
      'feedback_tag',
      'feedback_comment',
      'feedback_follow',
      'event_log',
    ]
    const before = []
    for (const table of unrelated) before.push(await snapshot(database, table))

    await applyMigrations(database, 21, 22)

    const expected = posts.map((post, index) => {
      const result = { ...post }
      delete result.desired_improvement
      result.classification = { ...post.classification, details: templates[index]!.kept }
      delete result.classification.relatedTopicIds
      return result
    })
    assert.deepEqual(
      (await database.query('select * from feedback_post order by public_id')).rows,
      expected,
    )
    assert.deepEqual(
      (await database.query('select post_id, tag_id from feedback_post_tag order by post_id')).rows,
      posts
        .map((post) => ({ post_id: post.id, tag_id: primaryId }))
        .sort((a, b) => a.post_id.localeCompare(b.post_id)),
    )
    assert.equal(
      (
        await database.query(
          "select 1 from information_schema.columns where table_name = 'feedback_post' and column_name = 'desired_improvement'",
        )
      ).rowCount,
      0,
    )
    assert.equal(
      (
        await database.query(
          "select 1 from pg_constraint where conname = 'feedback_post_improvement_valid'",
        )
      ).rowCount,
      0,
    )
    for (const [index, table] of unrelated.entries()) {
      assert.deepEqual(await snapshot(database, table), before[index])
    }
    await assert.rejects(
      database.query(
        `update feedback_post set classification = classification || '{"relatedTopicIds": []}'::jsonb`,
      ),
      /feedback_post_classification_required/,
    )
    await assert.rejects(
      database.query(`update feedback_post set classification = classification - 'primaryTopicId'`),
      /feedback_post_classification_required/,
    )
    assert.deepEqual(
      (await database.query('select * from feedback_post order by public_id')).rows,
      expected,
    )
  })
})

test('hidden field migration supports an empty reset catalog', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 21)
    await database.query('delete from feedback_tag')
    await applyMigrations(database, 21, 22)
    assert.deepEqual(await snapshot(database, 'feedback_tag'), [])
    assert.deepEqual(await snapshot(database, 'feedback_post'), [])
  })
})

test('Drizzle records hidden field migration once and retains the current schema on rerun', async () => {
  await withMigrationDatabase(async (database) => {
    const db = drizzle(database)
    const config = { migrationsFolder: './drizzle' }
    await migrate(db, config)
    const history = await snapshot(database, 'drizzle.__drizzle_migrations')
    assert.equal(history.length, 22)
    await migrate(db, config)
    assert.deepEqual(await snapshot(database, 'drizzle.__drizzle_migrations'), history)
    assert.equal(
      (
        await database.query(
          "select 1 from information_schema.columns where table_name = 'feedback_post' and column_name = 'desired_improvement'",
        )
      ).rowCount,
      0,
    )
  })
})
