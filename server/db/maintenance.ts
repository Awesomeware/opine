import { fileURLToPath } from 'node:url'
import { getTableName, is, sql } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { getDatabase } from './index.ts'
import * as schema from './schema.ts'

export async function migrateDatabase() {
  await migrate(getDatabase(), {
    migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)),
  })
}

// Operator-only: the CLI requires an explicit database name before calling this.
export async function resetDatabase(confirmedName: string) {
  await getDatabase().transaction(async (transaction) => {
    const result = await transaction.execute(sql`select current_database() as name`)
    if (!confirmedName || result.rows[0]?.name !== confirmedName)
      throw new Error('The confirmation must match the connected database name.')
    const existing = await transaction.execute<{ name: string }>(sql`
      select tablename as name from pg_tables where schemaname = 'public'
    `)
    const names = new Set(existing.rows.map((table) => table.name))
    const tables = Object.values(schema).filter(
      (value) => is(value, PgTable) && names.has(getTableName(value)),
    )
    // Reset may run before upgrading an older schema whose topic joins still reference posts.
    const retiredTables = ['feedback_post_tag', 'feedback_tag']
      .filter((name) => names.has(name))
      .map((name) => sql.identifier(name))
    const resetTables = [...tables, ...retiredTables]
    // No CASCADE: an unexpected external reference must fail without deleting its data.
    if (resetTables.length) {
      await transaction.execute(
        sql`truncate table ${sql.join(resetTables, sql`, `)} restart identity`,
      )
    }
  })
}
