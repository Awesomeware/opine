import { check, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { user } from '../../layers/auth/server/schema.ts'

// Shared account eligibility prevents an auth -> feedback capability dependency.
export const postingRestriction = pgTable(
  'posting_restriction',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<'timeout' | 'ban'>(),
    expiresAt: timestamp('expires_at', { withTimezone: true, precision: 3 }),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    check(
      'posting_restriction_valid',
      sql`coalesce((${table.kind} is null and ${table.expiresAt} is null) or (${table.kind} = 'ban' and ${table.expiresAt} is null) or (${table.kind} = 'timeout' and ${table.expiresAt} is not null), false)`,
    ),
    check('posting_restriction_version_valid', sql`${table.version} > 0`),
  ],
)
