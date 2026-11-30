import { getAuth } from '../../layers/auth/server/auth'
import { checkDatabaseReadiness } from '../db/readiness'

export default defineEventHandler(async () => {
  try {
    await getAuth().$context
    await checkDatabaseReadiness()
    return { status: 'ok' }
  } catch {
    console.error(
      'Application readiness failed. Check authentication settings, PostgreSQL availability, and migrations for this release.',
    )
    throw createError({ statusCode: 503, statusMessage: 'Application unavailable' })
  }
})
