import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Client } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import {
  applyMigrations,
  withMigrationDatabase,
} from '../../../../tests/helpers/migration-database.ts'

const topics = [
  { id: 'abilities', details: { names: ['Fireball'], classes: 'Mage' } },
  { id: 'items', details: { names: ['Staff'], classes: 'Mage' } },
  { id: 'encounters', details: { names: ['Dragon'], zone: 'Forest' } },
  { id: 'quests', details: { names: ['Rescue'], zone: 'Forest' } },
  { id: 'progression', details: {} },
  { id: 'economy', details: { names: ['Gold'] } },
  { id: 'social', details: {} },
  { id: 'events', details: { names: ['Festival'] } },
  { id: 'interface', details: { feature: 'Map' } },
  { id: 'accessibility', details: { feature: 'Chat' } },
  { id: 'performance', details: {} },
  { id: 'presentation', details: { names: ['Forest'] } },
  { id: 'general', details: {} },
  { id: 'communication', details: { reference: 'https://example.test/news' } },
  { id: 'pricing', details: { product: 'Expansion' } },
  { id: 'service', details: {} },
  { id: 'enforcement', details: { reference: 'https://example.test/policy' } },
]

function legacyClassification(index: number) {
  const topic = topics[index]!
  return {
    primaryTopicId: `10000000-0000-4000-8000-${String(index + 2).padStart(12, '0')}`,
    intent: 'experience',
    templateKey: topic.id === 'general' ? 'none' : topic.id,
    templateVersion: 1,
    details: { ...topic.details, discarded: 'Remove unknown details' },
  }
}

async function snapshot(database: Client, table: string) {
  return (await database.query(`select * from ${table} order by 1, 2`)).rows
}

async function prepare(database: Client) {
  await applyMigrations(database, 0, 22)
  await database.query(
    "insert into auth_user(id,name,email) values ('game-upgrade','Author','game-upgrade@example.test')",
  )
}

test('game package upgrade converts all topics, including archived posts, and retires only catalog data', async () => {
  await withMigrationDatabase(async (database) => {
    await prepare(database)
    // Unreferenced custom topics and administrator catalog changes are intentionally retired.
    await database.query(`insert into feedback_tag(name,description,"group",template_key,template_version)
      values ('Custom topic','Discard catalog metadata','game','none',1)`)
    await database.query(`update feedback_tag set name = 'Customized title', template_key = 'items', version = 5
      where id = '10000000-0000-4000-8000-000000000002'`)
    const posts = []
    for (const [index] of topics.entries()) {
      const classification = legacyClassification(index)
      const {
        rows: [post],
      } = await database.query(
        `insert into feedback_post(public_id,author_id,title,description,classification,edited_at,locked_at,archived_at)
         values ($1,'game-upgrade','Keep title','Keep description',$2,
           '2026-01-02T03:04:05Z','2026-01-03T03:04:05Z',$3) returning *`,
        [
          `GamePost00${String(index).padStart(2, '0')}`,
          classification,
          index % 2 ? '2026-01-04T03:04:05Z' : null,
        ],
      )
      posts.push(post)
      await database.query('insert into feedback_post_tag(post_id,tag_id) values ($1,$2)', [
        post.id,
        classification.primaryTopicId,
      ])
    }
    await database.query(
      "insert into feedback_comment(public_id,post_id,author_id,body,type) values ('GameComment1',$1,'game-upgrade','Keep discussion','discussion')",
      [posts[0].id],
    )
    await database.query(
      "insert into feedback_follow(post_id,user_id) values ($1,'game-upgrade')",
      [posts[0].id],
    )
    await database.query(
      "insert into feedback_reaction(post_id,user_id,kind) values ($1,'game-upgrade','agree')",
      [posts[0].id],
    )
    await database.query("insert into feedback_review(post_id,label) values ($1,'needs_action')", [
      posts[0].id,
    ])
    const {
      rows: [response],
    } = await database.query(
      "insert into feedback_official_response(public_id,post_id,author_id,body) values ('GameResponse',$1,'game-upgrade','Keep response') returning id",
      [posts[0].id],
    )
    await database.query(
      "insert into feedback_notification(response_id,user_id) values ($1,'game-upgrade')",
      [response.id],
    )
    for (const eventType of ['post.created', 'tag.created', 'tag.updated', 'post.archived']) {
      await database.query(
        "insert into event_log(event_type,actor_id,details) values ($1,'game-upgrade',$2)",
        [eventType, { postId: posts[0].id }],
      )
    }
    const preservedTables = [
      'auth_user',
      'feedback_comment',
      'feedback_follow',
      'feedback_reaction',
      'feedback_review',
      'feedback_official_response',
      'feedback_notification',
    ]
    const before = []
    for (const table of preservedTables) before.push(await snapshot(database, table))
    const events = (await snapshot(database, 'event_log')).filter(
      (event) => !['tag.created', 'tag.updated'].includes(event.event_type),
    )

    await applyMigrations(database, 22, 23)

    const expected = posts.map((post, index) => ({
      ...post,
      classification: {
        gameId: 'eqlegends',
        topicId: topics[index]!.id,
        intent: 'experience',
        details: topics[index]!.details,
      },
    }))
    assert.deepEqual(
      (await database.query('select * from feedback_post order by public_id')).rows,
      expected,
    )
    for (const [index, table] of preservedTables.entries())
      assert.deepEqual(await snapshot(database, table), before[index])
    assert.deepEqual(await snapshot(database, 'event_log'), events)
    assert.deepEqual(
      (
        await database.query(
          "select to_regclass('feedback_tag') as catalog, to_regclass('feedback_post_tag') as assignments",
        )
      ).rows,
      [{ catalog: null, assignments: null }],
    )
    assert.equal(
      (await database.query("select to_regclass('feedback_post_topic_idx') as name")).rows[0].name,
      'feedback_post_topic_idx',
    )
    await assert.rejects(
      database.query('update feedback_post set classification = null where id = $1', [posts[0].id]),
      { code: '23502' },
    )
    for (const classification of [
      {},
      { ...expected[0].classification, primaryTopicId: legacyClassification(0).primaryTopicId },
      { ...expected[0].classification, templateKey: 'abilities' },
      { ...expected[0].classification, gameId: null },
      { ...expected[0].classification, topicId: 'Not a slug' },
      { topicId: 'abilities', intent: 'experience', details: {} },
    ]) {
      await assert.rejects(
        database.query('update feedback_post set classification = $1 where id = $2', [
          classification,
          posts[0].id,
        ]),
        /feedback_post_classification_required/,
      )
    }
    assert.deepEqual(
      (await database.query('select * from feedback_post order by public_id')).rows,
      expected,
    )
  })
})

for (const scenario of ['custom-topic', 'wrong-template', 'wrong-version'] as const) {
  test(`game package upgrade fails atomically for archived ${scenario} posts`, async () => {
    await withMigrationDatabase(async (database) => {
      await prepare(database)
      const classification = legacyClassification(0)
      if (scenario === 'custom-topic') {
        classification.primaryTopicId = '20000000-0000-4000-8000-000000000001'
        await database.query(
          `insert into feedback_tag(id,name,description,"group",template_key,template_version)
          values ($1,'Custom topic','Custom','game','abilities',1)`,
          [classification.primaryTopicId],
        )
      } else if (scenario === 'wrong-template') {
        classification.templateKey = 'classes'
      } else {
        classification.templateVersion = 2
      }
      const {
        rows: [post],
      } = await database.query(
        `insert into feedback_post(public_id,author_id,title,description,classification,archived_at)
         values ('GameBlocked1','game-upgrade','Keep title','Keep body',$1,now()) returning id`,
        [classification],
      )
      await database.query('insert into feedback_post_tag(post_id,tag_id) values ($1,$2)', [
        post.id,
        classification.primaryTopicId,
      ])
      await database.query(
        "insert into event_log(event_type,actor_id,details) values ('tag.created','game-upgrade','{}')",
      )
      const tables = ['feedback_post', 'feedback_post_tag', 'feedback_tag', 'event_log']
      const before = []
      for (const table of tables) before.push(await snapshot(database, table))
      await assert.rejects(
        applyMigrations(database, 22, 23),
        /Cannot migrate game packages:.*GameBlocked1/,
      )
      for (const [index, table] of tables.entries())
        assert.deepEqual(await snapshot(database, table), before[index])
      assert.equal(
        (await database.query("select to_regclass('feedback_post_topic_idx') as name")).rows[0]
          .name,
        null,
      )
    })
  })
}

test('game package upgrade supports an empty catalog and complete history reruns', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 22)
    await database.query('delete from feedback_tag')
    await applyMigrations(database, 22, 23)
    assert.deepEqual(await snapshot(database, 'feedback_post'), [])
  })
  await withMigrationDatabase(async (database) => {
    const db = drizzle(database)
    const config = { migrationsFolder: './drizzle' }
    await migrate(db, config)
    const history = await snapshot(database, 'drizzle.__drizzle_migrations')
    assert.equal(history.length, 23)
    await migrate(db, config)
    assert.deepEqual(await snapshot(database, 'drizzle.__drizzle_migrations'), history)
  })
})
