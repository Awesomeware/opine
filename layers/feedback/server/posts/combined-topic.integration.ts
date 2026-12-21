import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Client } from 'pg'
import { setTimeout } from 'node:timers/promises'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import {
  applyMigrations,
  withMigrationDatabase,
} from '../../../../tests/helpers/migration-database.ts'

const classesId = '10000000-0000-4000-8000-000000000001'
const abilitiesId = '10000000-0000-4000-8000-000000000002'
const itemsId = '10000000-0000-4000-8000-000000000003'
const customId = '20000000-0000-4000-8000-000000000001'

async function snapshot(database: Client, table: string) {
  return (await database.query(`select * from ${table} order by 1, 2`)).rows
}

async function prepare(database: Client) {
  await applyMigrations(database, 0, 20)
  await database.query(
    "insert into auth_user (id, name, email) values ('combined-upgrade', 'Author', 'combined@example.test')",
  )
  await database.query(
    `insert into feedback_tag (id,name,description,"group",template_key,template_version)
     values ($1,'Custom class topic','Keep custom topic','character','classes',1)`,
    [customId],
  )
}

test('combined topic upgrade preserves content, historical templates and unrelated topics', async () => {
  await withMigrationDatabase(async (database) => {
    await prepare(database)
    // Catalog customization does not change the stored templates of existing posts.
    await database.query(
      "update feedback_tag set template_key = 'items', version = 3 where id = $1",
      [classesId],
    )
    await database.query('update feedback_tag set is_active = false where id = $1', [abilitiesId])
    const fixtures = [
      {
        primaryTopicId: classesId,
        relatedTopicIds: [abilitiesId, itemsId],
        templateKey: 'classes',
        details: { classes: 'Mage / Cleric', level: '20–30' },
      },
      {
        primaryTopicId: abilitiesId,
        relatedTopicIds: [classesId],
        templateKey: 'abilities',
        details: { names: ['Fireball'], classes: 'Mage', rank: 'II', level: '20' },
      },
      {
        primaryTopicId: itemsId,
        relatedTopicIds: [classesId, abilitiesId],
        templateKey: 'items',
        details: { names: ['Staff'] },
      },
      {
        primaryTopicId: customId,
        relatedTopicIds: [],
        templateKey: 'classes',
        details: { classes: 'Warrior', level: '10' },
      },
      {
        primaryTopicId: classesId,
        relatedTopicIds: [],
        templateKey: 'items',
        details: { names: ['Historical item'], source: 'Quest' },
      },
      {
        primaryTopicId: itemsId,
        relatedTopicIds: [],
        templateKey: 'items',
        details: { names: ['Untouched item'] },
      },
    ]
    const posts = []
    for (const [index, fixture] of fixtures.entries()) {
      const {
        rows: [post],
      } = await database.query(
        `insert into feedback_post(public_id, author_id, title, description, classification, edited_at)
         values ($1,'combined-upgrade','Keep title','Keep content',$2,'2026-01-02T03:04:05Z') returning *`,
        [`MergePost00${index}`, { ...fixture, intent: 'adjust', templateVersion: 1 }],
      )
      posts.push(post)
      for (const topicId of [fixture.primaryTopicId, ...fixture.relatedTopicIds]) {
        await database.query('insert into feedback_post_tag(post_id,tag_id) values ($1,$2)', [
          post.id,
          topicId,
        ])
      }
    }
    await database.query(
      "insert into feedback_comment(public_id,post_id,author_id,body,type) values ('MergeComment',$1,'combined-upgrade','Keep discussion','discussion')",
      [posts[0].id],
    )
    await database.query(
      "insert into feedback_follow(post_id,user_id) values ($1,'combined-upgrade')",
      [posts[0].id],
    )
    await database.query(
      "insert into event_log(event_type,actor_id,details) values ('post.created','combined-upgrade',$1)",
      [{ postId: posts[0].id }],
    )
    const preservedTables = ['feedback_comment', 'feedback_follow', 'event_log']
    const before = []
    for (const table of preservedTables) before.push(await snapshot(database, table))
    const tagsBefore = await snapshot(database, 'feedback_tag')

    await applyMigrations(database, 20, 21)

    const expectedPosts = posts.map((post) => {
      const classification = post.classification
      const primaryTopicId =
        classification.primaryTopicId === classesId ? abilitiesId : classification.primaryTopicId
      return {
        ...post,
        classification: {
          ...classification,
          primaryTopicId,
          relatedTopicIds: [
            ...new Set(
              classification.relatedTopicIds.map((id: string) =>
                id === classesId ? abilitiesId : id,
              ),
            ),
          ]
            .filter((id) => id !== primaryTopicId)
            .sort(),
          templateKey:
            classification.primaryTopicId === classesId && classification.templateKey === 'classes'
              ? 'abilities'
              : classification.templateKey,
        },
      }
    })
    assert.deepEqual(
      (await database.query('select * from feedback_post order by public_id')).rows,
      expectedPosts,
    )
    for (const post of expectedPosts) {
      const ids = (
        await database.query(
          'select tag_id from feedback_post_tag where post_id = $1 order by tag_id',
          [post.id],
        )
      ).rows.map((row) => row.tag_id)
      assert.deepEqual(
        ids,
        [post.classification.primaryTopicId, ...post.classification.relatedTopicIds].sort(),
      )
    }
    assert.deepEqual(
      await snapshot(database, 'feedback_tag'),
      tagsBefore
        .filter((tag) => tag.id !== classesId)
        .map((tag) =>
          tag.id === abilitiesId
            ? {
                ...tag,
                name: 'Classes, builds, spells and abilities',
                description: 'Feedback about classes, builds, spells and abilities.',
                template_key: 'abilities',
                template_version: 1,
                version: tag.version + 1,
              }
            : tag,
        ),
    )
    for (const [index, table] of preservedTables.entries()) {
      assert.deepEqual(await snapshot(database, table), before[index])
    }
  })
})

test('combined topic upgrade fails atomically on a conflicting custom name', async () => {
  await withMigrationDatabase(async (database) => {
    await prepare(database)
    await database.query('update feedback_tag set name = $1 where id = $2', [
      'Classes, builds, spells and abilities',
      customId,
    ])
    const before = await snapshot(database, 'feedback_tag')
    await assert.rejects(applyMigrations(database, 20, 21), /feedback_tag_name_unique/)
    assert.deepEqual(await snapshot(database, 'feedback_tag'), before)
  })
})

test('combined topic migration supports an empty reset catalog', async () => {
  await withMigrationDatabase(async (database) => {
    await applyMigrations(database, 0, 20)
    await database.query('delete from feedback_tag')
    await applyMigrations(database, 20, 21)
    const topics = await snapshot(database, 'feedback_tag')
    assert.equal(topics.length, 1)
    assert.equal(topics[0].id, abilitiesId)
    assert.equal(topics[0].name, 'Classes, builds, spells and abilities')
  })
})

test('Drizzle does not rerun the combined topic migration or increment its catalog version', async () => {
  await withMigrationDatabase(async (database) => {
    const db = drizzle(database)
    const config = { migrationsFolder: './drizzle' }
    await migrate(db, config)
    const catalog = await snapshot(database, 'feedback_tag')
    const history = await snapshot(database, 'drizzle.__drizzle_migrations')
    await migrate(db, config)
    assert.deepEqual(await snapshot(database, 'feedback_tag'), catalog)
    assert.deepEqual(await snapshot(database, 'drizzle.__drizzle_migrations'), history)
  })
})

test('combined topic migration waits for an in-flight creator before remapping its new post', async () => {
  await withMigrationDatabase(async (database) => {
    await prepare(database)
    const {
      rows: [connection],
    } = await database.query('select current_database() as name, pg_backend_pid() as pid')
    const url = new URL(process.env.OPINE_TEST_DATABASE_URL!)
    url.pathname = `/${connection.name}`
    const creator = new Client({ connectionString: url.toString() })
    let migration: Promise<void | Error> | undefined
    try {
      await creator.connect()
      await creator.query("set statement_timeout = '10s'")
      await database.query("set statement_timeout = '10s'")
      await creator.query('begin')
      // Match creation's limit check, then its catalog assignment share lock.
      await creator.query("select id from feedback_post where author_id = 'combined-upgrade'")
      await creator.query('select id from feedback_tag where id = $1 for share', [classesId])
      migration = applyMigrations(database, 20, 21).catch((error: Error) => error)
      let blockedOnPost = false
      for (let attempt = 0; attempt < 100; attempt++) {
        const {
          rows: [lock],
        } = await creator.query(
          `select exists(select 1 from pg_locks where pid = $1
           and relation = 'feedback_post'::regclass and not granted) as waiting`,
          [connection.pid],
        )
        if (lock.waiting) {
          blockedOnPost = true
          break
        }
        await setTimeout(10)
      }
      assert.ok(
        blockedOnPost,
        'Migration must wait for the creator’s initial post read before locking topics',
      )
      const classification = {
        primaryTopicId: classesId,
        relatedTopicIds: [],
        intent: 'adjust',
        templateKey: 'classes',
        templateVersion: 1,
        details: { classes: 'Mage' },
      }
      const {
        rows: [post],
      } = await creator.query(
        `insert into feedback_post(public_id,author_id,title,description,classification)
         values ('Concurrent01','combined-upgrade','Concurrent title','Concurrent body',$1) returning *`,
        [classification],
      )
      await creator.query('insert into feedback_post_tag(post_id,tag_id) values ($1,$2)', [
        post.id,
        classesId,
      ])
      await creator.query('commit')
      assert.equal(await migration, undefined)
      assert.deepEqual(
        (await database.query('select * from feedback_post where id = $1', [post.id])).rows,
        [
          {
            ...post,
            classification: {
              ...classification,
              primaryTopicId: abilitiesId,
              templateKey: 'abilities',
            },
          },
        ],
      )
      assert.deepEqual(
        (await database.query('select tag_id from feedback_post_tag where post_id = $1', [post.id]))
          .rows,
        [{ tag_id: abilitiesId }],
      )
    } finally {
      await creator.query('rollback')
      await creator.end()
      await migration
    }
  })
})
