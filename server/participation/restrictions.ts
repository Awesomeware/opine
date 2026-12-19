import { eq } from 'drizzle-orm'
import type { getDatabase } from '../db/index.ts'
import { postingRestriction } from './schema.ts'

type Database = ReturnType<typeof getDatabase>
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]

export async function getPostingRestriction(database: Database | Transaction, userId: string) {
  const [row] = await database
    .select()
    .from(postingRestriction)
    .where(eq(postingRestriction.userId, userId))
  return {
    version: row?.version ?? 0,
    restriction:
      row?.kind && (row.kind === 'ban' || row.expiresAt!.getTime() > Date.now())
        ? { kind: row.kind, expiresAt: row.expiresAt?.toISOString() ?? null }
        : null,
  }
}

export class RestrictedRoleGrantError extends Error {
  statusCode = 409
  constructor() {
    super('Lift the posting restriction before granting a privileged role.')
  }
}
