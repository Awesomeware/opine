import type { getDatabase } from '../../../../server/db/index.ts'

export type FeedbackTransaction = Parameters<
  Parameters<ReturnType<typeof getDatabase>['transaction']>[0]
>[0]
