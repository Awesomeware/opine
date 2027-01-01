import assert from 'node:assert/strict'
import { test } from 'node:test'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { closeDatabase, getDatabase } from './index.ts'
import { checkDatabaseReadiness } from './readiness.ts'
import { withTestDatabase } from '../../tests/helpers/test-database.ts'

test('readiness rejects empty or incomplete schemas and feedback for another game', async () => {
  await withTestDatabase(async (database) => {
    const original = process.env.DATABASE_URL!
    const url = new URL(original)
    url.pathname = `/${(await database.query('select current_database() as name')).rows[0].name}`
    await closeDatabase()
    process.env.DATABASE_URL = url.toString()
    try {
      await assert.rejects(checkDatabaseReadiness())
      await migrate(getDatabase(), { migrationsFolder: './drizzle' })
      await checkDatabaseReadiness()
      await database.query(
        "insert into auth_user(id,name,email) values ('readiness-game','Author','readiness-game@example.test')",
      )
      await database.query(`insert into feedback_post(public_id,author_id,title,description,classification,archived_at)
        values ('ReadyGame001','readiness-game','Other game','Retain this content',
          '{"gameId":"othergame","topicId":"general","intent":"experience","details":{}}',now())`)
      await assert.rejects(checkDatabaseReadiness(), /Stored feedback belongs to a different game/)
      await database.query(
        "update feedback_post set classification = jsonb_set(classification, '{gameId}', '\"eqlegends\"'::jsonb)",
      )
      await checkDatabaseReadiness()
      await database.query('alter table feedback_post rename column title to missing_title')
      await assert.rejects(checkDatabaseReadiness())
    } finally {
      await closeDatabase()
      process.env.DATABASE_URL = original
    }
  })
})
