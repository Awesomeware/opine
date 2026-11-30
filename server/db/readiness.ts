import { is, sql } from 'drizzle-orm'
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core'
import journal from '../../drizzle/meta/_journal.json' with { type: 'json' }
import { getDatabase } from './index.ts'
import * as schema from './schema.ts'

/** Check the release's migration and mapped columns, without reading application data. */
export async function checkDatabaseReadiness() {
  const database = getDatabase()
  const migrations = await database.execute<{ created_at: string }>(sql`
    select created_at from drizzle.__drizzle_migrations
    where created_at = ${journal.entries.at(-1)!.when} limit 1
  `)
  if (Number(migrations.rows[0]?.created_at) !== journal.entries.at(-1)!.when) {
    throw new Error(
      "Required database migration is missing. Run this release's migrations before starting it.",
    )
  }
  // Zero-row projections catch a missing table/column even if migration history was copied.
  const projections = Object.values(schema)
    .filter((table) => is(table, PgTable))
    .map((table) => {
      const config = getTableConfig(table)
      return sql`select ${sql.join(
        config.columns.map((column) => sql`${column}`),
        sql`, `,
      )} from ${table} limit 0`
    })
  for (const projection of projections) await database.execute(projection)
}
