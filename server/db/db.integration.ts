import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { afterEach, test } from 'node:test'
import { sql } from 'drizzle-orm'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { closeDatabase, getDatabase } from './index.ts'
import { applyMigrations, withMigrationDatabase } from '../../tests/helpers/migration-database.ts'

const databaseUrl = process.env.OPINE_TEST_DATABASE_URL
assert.ok(databaseUrl, 'Run integration tests with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, databaseUrl)
const databaseName = new URL(databaseUrl).pathname.slice(1)

afterEach(closeDatabase)

test('removing write receipts preserves existing feedback and its cooldown timestamp', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 6)
    await database.query(
      "insert into auth_user (id, name, email) values ('receipt-upgrade', 'Author', 'upgrade@example.test')",
    )
    const {
      rows: [post],
    } = await database.query(
      "insert into feedback_post (author_id, category_id, title, description) select 'receipt-upgrade', id, 'Existing post', 'Keep this content' from feedback_category limit 1 returning *",
    )
    await database.query(
      "insert into feedback_comment (post_id, author_id, body, type) values ($1, 'receipt-upgrade', 'Keep this comment', 'question')",
      [post.id],
    )
    await database.query(
      "insert into feedback_follow (post_id, user_id) values ($1, 'receipt-upgrade')",
      [post.id],
    )
    await database.query(
      "insert into feedback_write_receipt (actor_id, request_id, operation, request_hash, result) values ('receipt-upgrade', gen_random_uuid(), 'create-post', 'obsolete', $1)",
      [{ id: post.id }],
    )
    const comments = (await database.query('select * from feedback_comment')).rows
    const follows = (await database.query('select * from feedback_follow')).rows

    await applyMigrations(database, 6, 7)

    assert.equal(
      (await database.query("select to_regclass('public.feedback_write_receipt') as receipt_table"))
        .rows[0].receipt_table,
      null,
    )
    assert.deepEqual((await database.query('select * from feedback_post')).rows, [post])
    assert.deepEqual((await database.query('select * from feedback_comment')).rows, comments)
    assert.deepEqual((await database.query('select * from feedback_follow')).rows, follows)
  })
})

test('queries PostgreSQL and reconnects after closing the pool', async () => {
  const first = getDatabase()
  assert.equal(getDatabase(), first)
  const result = await first.execute(sql`select current_database() as name, 1 as value`)
  assert.equal(result.rows[0]?.value, 1)
  assert.equal(result.rows[0]?.name, databaseName)
  await closeDatabase()
  const second = getDatabase()
  assert.notEqual(first, second)
  assert.equal((await second.execute(sql`select 2 as value`)).rows[0]?.value, 2)
})

test('moderation migration preserves existing content and starts with an empty event log', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 7)
    await database.query(
      "insert into auth_user (id, name, email) values ('moderation-upgrade', 'Author', 'moderation@example.test')",
    )
    const {
      rows: [post],
    } = await database.query(
      "insert into feedback_post (author_id, category_id, title, description) select 'moderation-upgrade', id, 'Existing post', 'Keep this content' from feedback_category limit 1 returning *",
    )

    await applyMigrations(database, 7, 8)

    assert.deepEqual((await database.query('select * from feedback_post')).rows, [
      { ...post, locked_at: null, archived_at: null },
    ])
    assert.deepEqual((await database.query('select * from event_log')).rows, [])
  })
})

test('committed migrations can be reapplied without changing history or stored data', async () => {
  const config = { migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)) }
  const database = getDatabase()
  const history = await database.execute(
    sql`select * from drizzle.__drizzle_migrations order by id`,
  )
  assert.equal(history.rows.length, readMigrationFiles(config).length)

  await database.execute(sql`create table opine_test_persistence (value text not null)`)
  try {
    await database.execute(sql`insert into opine_test_persistence (value) values ('persisted')`)
    await migrate(database, config)
    await closeDatabase()

    const reconnected = getDatabase()
    assert.deepEqual(
      (await reconnected.execute(sql`select * from drizzle.__drizzle_migrations order by id`)).rows,
      history.rows,
    )
    assert.deepEqual(
      (await reconnected.execute(sql`select value from opine_test_persistence`)).rows,
      [{ value: 'persisted' }],
    )
  } finally {
    await getDatabase().execute(sql`drop table opine_test_persistence`)
  }
})

test('removing categories preserves posts, assigned tags and business events', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 9)
    await database.query(
      "insert into auth_user (id, name, email) values ('category-upgrade', 'Author', 'category@example.test')",
    )
    const {
      rows: [post],
    } = await database.query(
      "insert into feedback_post (author_id, category_id, title, description) select 'category-upgrade', id, 'Tagged post', 'Keep this content' from feedback_category limit 1 returning *",
    )
    await database.query(
      "insert into feedback_post_tag select $1, id from feedback_tag where name in ('Gameplay', 'UI')",
      [post.id],
    )
    await database.query(
      "insert into event_log (event_type, actor_id, details) values ('post.created', 'category-upgrade', $1)",
      [{ postId: post.id }],
    )
    const tags = (await database.query('select * from feedback_post_tag order by tag_id')).rows
    const events = (await database.query('select * from event_log')).rows
    await applyMigrations(database, 9, 10)
    const { category_id: _categoryId, ...expected } = post
    assert.deepEqual((await database.query('select * from feedback_post')).rows, [expected])
    assert.deepEqual(
      (await database.query('select * from feedback_post_tag order by tag_id')).rows,
      tags,
    )
    assert.deepEqual((await database.query('select * from event_log')).rows, events)
    assert.deepEqual(
      (
        await database.query(
          "select to_regclass('feedback_category') as category, to_regclass('feedback_category_change') as history",
        )
      ).rows,
      [{ category: null, history: null }],
    )
  })
})

test('private review migration preserves public content without inferring review decisions', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 12)
    await database.query(
      "insert into auth_user (id, name, email) values ('review-upgrade', 'Manager', 'review@example.test')",
    )
    const {
      rows: [post],
    } = await database.query(
      "insert into feedback_post (public_id, author_id, title, description, status, workflow_version) values ('postReview12', 'review-upgrade', 'Keep proposal', 'Keep content', 'planned', 4) returning *",
    )
    const {
      rows: [response],
    } = await database.query(
      "insert into feedback_official_response (public_id, post_id, author_id, body, previous_status, status) values ('replyReview1', $1, 'review-upgrade', 'Keep official explanation', 'new', 'planned') returning *",
      [post.id],
    )
    await database.query(
      "insert into feedback_comment (public_id, post_id, author_id, body, type) values ('commentRev12', $1, 'review-upgrade', 'Keep question', 'question')",
      [post.id],
    )
    await database.query(
      "insert into feedback_follow (post_id,user_id) values ($1,'review-upgrade')",
      [post.id],
    )
    await database.query(
      "insert into feedback_notification (response_id,user_id) values ($1,'review-upgrade')",
      [response.id],
    )
    await database.query(
      "insert into event_log (event_type,actor_id,details) values ('official_response.published','review-upgrade',$1)",
      [{ postId: post.id, responseId: response.id }],
    )
    const preservedTables = [
      'feedback_comment',
      'feedback_follow',
      'feedback_notification',
      'event_log',
    ]
    const before = await Promise.all(
      preservedTables.map(async (table) => (await database.query(`select * from ${table}`)).rows),
    )

    await applyMigrations(database, 12, 13)

    const { status: _status, workflow_version: _version, ...publicPost } = post
    const {
      status: _responseStatus,
      previous_status: _previousStatus,
      ...publicResponse
    } = response
    assert.deepEqual((await database.query('select * from feedback_post')).rows, [publicPost])
    assert.deepEqual((await database.query('select * from feedback_official_response')).rows, [
      publicResponse,
    ])
    for (const [index, table] of preservedTables.entries()) {
      assert.deepEqual((await database.query(`select * from ${table}`)).rows, before[index])
    }
    assert.deepEqual((await database.query('select * from feedback_review')).rows, [])
    assert.equal(
      (await database.query("select to_regtype('feedback_status') as value")).rows[0].value,
      null,
    )
    await assert.rejects(
      database.query('insert into feedback_review (post_id,version) values ($1,0)', [post.id]),
      { code: '23514' },
    )
  })
})

test('removing edit versions preserves content, edit markers and private review checkpoints', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 13)
    await database.query(
      "insert into auth_user (id, name, email) values ('edit-upgrade', 'Author', 'edit@example.test')",
    )
    const {
      rows: [post],
    } = await database.query(
      "insert into feedback_post (public_id,author_id,title,description,version,edited_at) values ('postEdit1234','edit-upgrade','Keep title','Keep body',4,now()) returning *",
    )
    const {
      rows: [comment],
    } = await database.query(
      "insert into feedback_comment (public_id,post_id,author_id,body,type,version,edited_at) values ('commentEdit1',$1,'edit-upgrade','Keep comment','context',3,now()) returning *",
      [post.id],
    )
    const {
      rows: [review],
    } = await database.query(
      "insert into feedback_review (post_id,version,reviewed_at,reviewed_by,handled_through) values ($1,7,now(),'edit-upgrade',now()) returning *",
      [post.id],
    )
    await applyMigrations(database, 13, 14)
    for (const [table, row] of [
      ['feedback_post', post],
      ['feedback_comment', comment],
      ['feedback_review', review],
    ] as const) {
      const { version: _version, ...expected } = row
      assert.deepEqual((await database.query(`select * from ${table}`)).rows, [expected])
    }
    assert.equal(
      (await database.query('select version from feedback_tag limit 1')).rows[0].version,
      1,
    )
  })
})

test('private labels start unlabelled without inferring resolution or changing public content', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 14)
    await database.query(
      "insert into auth_user (id, name, email) values ('label-upgrade', 'Manager', 'labels@example.test')",
    )
    const { rows: posts } = await database.query(
      "insert into feedback_post (public_id,author_id,title,description) values ('LabelPost001','label-upgrade','Preserved title','Preserved text'),('LabelPost002','label-upgrade','Other title','Other text') returning *",
    )
    await database.query(
      "insert into feedback_review (post_id,reviewed_at,reviewed_by,handled_through) values ($1,now(),'label-upgrade',now()),($2,null,null,null)",
      [posts[0].id, posts[1].id],
    )
    await applyMigrations(database, 14, 15)
    const rows = (await database.query('select * from feedback_review')).rows
    assert.equal(rows.length, 2)
    for (const row of rows) assert.deepEqual(row, { post_id: row.post_id, label: null })
    assert.deepEqual(
      (await database.query('select * from feedback_post order by public_id')).rows,
      [...posts].sort((a, b) => a.public_id.localeCompare(b.public_id)),
    )
    await assert.rejects(database.query("update feedback_review set label='reviewed'"), {
      code: '22P02',
    })
  })
})

test('classification upgrade refuses existing prototype posts and requires classification after a clean start', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 15)
    await database.query(
      "insert into auth_user(id,name,email) values ('prototype','Prototype','prototype@example.test')",
    )
    await database.query(
      "insert into feedback_post(public_id,author_id,title,description) values ('Prototype001','prototype','Old prototype','Disposable content')",
    )
    await assert.rejects(applyMigrations(database, 15, 16), /empty prototype database/)
    assert.equal(
      (await database.query('select count(*)::int as count from feedback_post')).rows[0].count,
      1,
    )
    await database.query('delete from feedback_post')
    await applyMigrations(database, 15, 22)
    assert.equal(
      (await database.query('select count(*)::int as count from feedback_tag')).rows[0].count,
      17,
    )
    await assert.rejects(
      database.query(
        "insert into feedback_post(public_id,author_id,title,description) values ('Prototype002','prototype','Missing classification','Rejected')",
      ),
      { code: '23502' },
    )
    await assert.rejects(
      database.query(
        "insert into feedback_post(public_id,author_id,title,description,classification) values ('Prototype003','prototype','Invalid classification','Rejected','{}'::jsonb)",
      ),
      { code: '23514' },
    )
  })
})

test('removing play context preserves other classification details, content and associations', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 17)
    await database.query(
      "insert into auth_user(id,name,email) values ('context-upgrade','Author','context@example.test')",
    )
    const classification = {
      primaryTopicId: '10000000-0000-4000-8000-000000000001',
      relatedTopicIds: ['10000000-0000-4000-8000-000000000002'],
      intent: 'broken',
      templateKey: 'classes',
      templateVersion: 1,
      details: { classes: 'Mage', level: '20–30', playContext: 'Solo', reproduction: 'Cast twice' },
    }
    const { rows: posts } = await database.query(
      `insert into feedback_post(public_id,author_id,title,description,classification,edited_at)
       values ('ContextPost1','context-upgrade','Keep title','Keep body',$1,now()),
              ('ContextPost2','context-upgrade','Other title','Other body',$2,null)
       returning *`,
      [classification, { ...classification, details: { classes: 'Cleric' } }],
    )
    await database.query('insert into feedback_post_tag(post_id,tag_id) values ($1,$2),($1,$3)', [
      posts[0].id,
      classification.primaryTopicId,
      classification.relatedTopicIds[0],
    ])
    await database.query(
      "insert into feedback_comment(public_id,post_id,author_id,body,type) values ('ContextComm1',$1,'context-upgrade','Keep comment','question')",
      [posts[0].id],
    )
    await database.query(
      "insert into feedback_follow(post_id,user_id) values ($1,'context-upgrade')",
      [posts[0].id],
    )
    await database.query(
      "insert into event_log(event_type,actor_id,details) values ('post.created','context-upgrade',$1)",
      [{ postId: posts[0].id }],
    )
    const preservedTables = [
      'feedback_post_tag',
      'feedback_comment',
      'feedback_follow',
      'event_log',
    ]
    const before = await Promise.all(
      preservedTables.map(async (table) => (await database.query(`select * from ${table}`)).rows),
    )

    await applyMigrations(database, 17, 18)

    const { playContext: _playContext, ...details } = classification.details
    assert.deepEqual(
      (await database.query('select * from feedback_post order by public_id')).rows,
      [{ ...posts[0], classification: { ...classification, details } }, posts[1]],
    )
    for (const [index, table] of preservedTables.entries()) {
      assert.deepEqual((await database.query(`select * from ${table}`)).rows, before[index])
    }
  })
})
