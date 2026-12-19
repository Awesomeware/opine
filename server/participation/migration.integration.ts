import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMigrations, withMigrationDatabase } from '../../tests/helpers/migration-database.ts'

assert.ok(process.env.OPINE_TEST_DATABASE_URL, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)

test('moderation upgrade preserves existing content and references without inferring restrictions or targets', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 19)
    await database.query(
      `insert into auth_user (id, name, email) values
       ('moderation-upgrade-author', 'Existing author', 'moderation-author@example.test'),
       ('moderation-upgrade-member', 'Existing member', 'moderation-member@example.test')`,
    )
    const classification = {
      primaryTopicId: '10000000-0000-4000-8000-000000000014',
      relatedTopicIds: [],
      intent: 'experience',
      templateKey: 'none',
      templateVersion: 1,
      details: {},
    }
    const { rows: posts } = await database.query<{ id: string }>(
      `insert into feedback_post (public_id, author_id, title, description, classification, archived_at)
       values ('upgrade-post', 'moderation-upgrade-author', 'Existing post', 'Preserve the proposal', $1, null),
              ('upgrade-arch', 'moderation-upgrade-author', 'Previously archived', 'Preserve archived content', $1, '2026-01-02T03:04:05.000Z')
       returning id`,
      [classification],
    )
    const postId = posts[0]!.id
    await database.query(
      `insert into feedback_comment (public_id, post_id, author_id, body, type)
       values ('upgrade-cmnt', $1, 'moderation-upgrade-member', 'Preserve this opinion', 'context')`,
      [postId],
    )
    await database.query(
      `insert into feedback_reaction (post_id, user_id, kind)
       values ($1, 'moderation-upgrade-member', 'agree')`,
      [postId],
    )
    const { rows: responses } = await database.query<{ id: string }>(
      `insert into feedback_official_response (public_id, post_id, author_id, body)
       values ('upgrade-resp', $1, 'moderation-upgrade-author', 'Preserve the official response') returning id`,
      [postId],
    )
    await database.query(
      `insert into feedback_follow (post_id, user_id) values ($1, 'moderation-upgrade-member')`,
      [postId],
    )
    await database.query(
      `insert into feedback_notification (response_id, user_id) values ($1, 'moderation-upgrade-member')`,
      [responses[0]!.id],
    )
    await database.query(
      `insert into event_log (event_type, actor_id, details) values ('post.archived', 'moderation-upgrade-author', $1)`,
      [{ postId: posts[1]!.id }],
    )
    const unchangedTables = [
      'auth_user',
      'feedback_post',
      'feedback_follow',
      'feedback_notification',
    ] as const
    const archivedTables = [
      'feedback_comment',
      'feedback_reaction',
      'feedback_official_response',
    ] as const
    const before = new Map<string, Record<string, unknown>[]>()
    for (const table of [...unchangedTables, ...archivedTables, 'event_log']) {
      before.set(table, (await database.query(`select * from ${table} order by 1, 2`)).rows)
    }

    await applyMigrations(database, 19, 20)

    for (const table of unchangedTables) {
      assert.deepEqual(
        (await database.query(`select * from ${table} order by 1, 2`)).rows,
        before.get(table),
        `${table} retains every existing column`,
      )
    }
    for (const table of archivedTables) {
      const rows = (await database.query(`select * from ${table} order by 1, 2`)).rows
      assert.deepEqual(
        rows.map(({ archived_at: archivedAt, ...row }) => {
          assert.equal(archivedAt, null, `${table} starts visible`)
          return row
        }),
        before.get(table),
        `${table} retains its identifiers, content and references`,
      )
    }
    const events = (await database.query('select * from event_log order by 1, 2')).rows
    assert.deepEqual(
      events.map(({ target_user_id: targetUserId, ...row }) => {
        assert.equal(targetUserId, null, 'Legacy events receive no inferred disciplinary target')
        return row
      }),
      before.get('event_log'),
    )
    assert.deepEqual((await database.query('select * from posting_restriction')).rows, [])
    await assert.rejects(
      database.query(
        `insert into feedback_comment (public_id, post_id, author_id, body, type)
       values ('upgrade-dupe', $1, 'moderation-upgrade-member', 'Duplicate opinion', 'suggestion')`,
        [postId],
      ),
      { code: '23505', constraint: 'feedback_opinion_author_unique' },
    )
  })
})
