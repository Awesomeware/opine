import { fileURLToPath } from 'node:url'
import { getTableName, is, sql } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { getDatabase } from './index.ts'
import * as schema from './schema.ts'
import { defaultFeedbackTags } from '../../layers/feedback/server/posts/tags.ts'

export async function migrateDatabase() {
  await migrate(getDatabase(), {
    migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)),
  })
}

// Operator-only: the CLI requires an explicit database name before calling this.
export async function resetDatabase(
  confirmedName: string,
  options: { seedCatalog?: boolean } = {},
) {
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
    // No CASCADE: an unexpected external reference must fail without deleting its data.
    if (tables.length) {
      await transaction.execute(sql`truncate table ${sql.join(tables, sql`, `)} restart identity`)
    }
    if (options.seedCatalog !== false) {
      await transaction.insert(schema.feedbackTag).values(defaultFeedbackTags)
    }
  })
}
