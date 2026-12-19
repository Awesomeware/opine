import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyMigrations,
  withMigrationDatabase,
} from '../../../../tests/helpers/migration-database.ts'
import { feedbackComment, feedbackOfficialResponse, feedbackPost } from '../schema.ts'

const databaseUrl = process.env.OPINE_TEST_DATABASE_URL
assert.ok(databaseUrl, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, databaseUrl)

test('public ID upgrade preserves content, UUID references and events', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 11)
    await database.query(
      "insert into auth_user (id, name, email) values ('public-id-upgrade', 'Author', 'public-id@example.test')",
    )
    const { rows: posts } = await database.query(
      "insert into feedback_post (author_id, title, description) select 'public-id-upgrade', 'Existing post ' || n, 'Keep this content' from generate_series(1, 20) n returning *",
    )
    const { rows: comments } = await database.query(
      "insert into feedback_comment (post_id, author_id, body, type) select id, author_id, 'Keep this comment', 'question' from feedback_post returning *",
    )
    const { rows: responses } = await database.query(
      "insert into feedback_official_response (post_id, author_id, body) select id, author_id, 'Keep this response' from feedback_post returning *",
    )
    await database.query(
      'insert into feedback_follow (post_id, user_id) select id, author_id from feedback_post',
    )
    await database.query(
      'insert into feedback_notification (response_id, user_id) select id, author_id from feedback_official_response',
    )
    await database.query(
      "insert into event_log (event_type, actor_id, details) values ('post.created', 'public-id-upgrade', $1)",
      [{ postId: posts[0].id }],
    )
    const follows = (await database.query('select * from feedback_follow order by post_id')).rows
    const notifications = (await database.query('select * from feedback_notification order by id'))
      .rows
    const events = (await database.query('select * from event_log order by id')).rows

    await applyMigrations(database, 11, 12)

    for (const [table, before] of [
      ['feedback_post', posts],
      ['feedback_comment', comments],
      ['feedback_official_response', responses],
    ] as const) {
      const after = (await database.query(`select * from ${table}`)).rows
      assert.equal(new Set(after.map((row) => row.public_id)).size, before.length)
      for (const { public_id: publicId, ...row } of after) {
        assert.match(publicId, /^[A-Za-z0-9_-]{12}$/)
        assert.deepEqual(
          row,
          before.find((old) => old.id === row.id),
        )
      }
      await assert.rejects(
        database.query(`update ${table} set public_id = 'invalid' where id = $1`, [before[0].id]),
        { code: '23514' },
      )
      await assert.rejects(
        database.query(`update ${table} set public_id = null where id = $1`, [before[0].id]),
        { code: '23502' },
      )
      await assert.rejects(
        database.query(`update ${table} set public_id = $1 where id = $2`, [
          after[0].public_id,
          after[1].id,
        ]),
        { code: '23505', constraint: `${table}_public_id_unique` },
      )
    }
    assert.deepEqual(
      (await database.query('select * from feedback_follow order by post_id')).rows,
      follows,
    )
    assert.deepEqual(
      (await database.query('select * from feedback_notification order by id')).rows,
      notifications,
    )
    assert.deepEqual((await database.query('select * from event_log order by id')).rows, events)

    // Exercise the current ID generator against the historical schema explicitly.
    const {
      rows: [post],
    } = await database.query(
      'insert into feedback_post (public_id, author_id, title, description) values ($1, $2, $3, $4) returning id, public_id as "publicId"',
      [feedbackPost.publicId.defaultFn!(), 'public-id-upgrade', 'New post', 'Generated public ID'],
    )
    assert.ok(post)
    const {
      rows: [comment],
    } = await database.query(
      'insert into feedback_comment (public_id, post_id, author_id, body, type) values ($1, $2, $3, $4, $5) returning public_id as "publicId"',
      [
        feedbackComment.publicId.defaultFn!(),
        post.id,
        'public-id-upgrade',
        'New comment',
        'question',
      ],
    )
    const {
      rows: [response],
    } = await database.query(
      'insert into feedback_official_response (public_id, post_id, author_id, body) values ($1, $2, $3, $4) returning public_id as "publicId"',
      [
        feedbackOfficialResponse.publicId.defaultFn!(),
        post.id,
        'public-id-upgrade',
        'New response',
      ],
    )
    for (const row of [post, comment, response]) {
      assert.ok(row)
      assert.match(row.publicId, /^[A-Za-z0-9_-]{12}$/)
    }
  })
})
