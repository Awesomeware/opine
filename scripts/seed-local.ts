import 'dotenv/config'
import { closeDatabase } from '../server/db/index.ts'
import { migrateDatabase } from '../server/db/maintenance.ts'
import { seedExampleData } from '../layers/feedback/server/example-data.ts'
import { loginWindowMs, startLocalDemoLogin, validateLocalDemoEnvironment } from './local-demo.ts'

let login: Awaited<ReturnType<typeof startLocalDemoLogin>> | undefined
let timer: ReturnType<typeof setTimeout> | undefined
async function shutdown() {
  clearTimeout(timer)
  if (login) {
    await new Promise<void>((resolve) => login!.server.close(() => resolve()))
  }
  await closeDatabase()
}

try {
  if (process.argv.length > 2) throw new Error('Usage: pnpm db:seed:local')
  // Validate before migrations or inserts; the database command remains separately available.
  validateLocalDemoEnvironment(process.env)
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Invalid local demo configuration.')
  process.exitCode = 1
}
if (!process.exitCode) {
  try {
    await migrateDatabase()
    const { createdPosts } = await seedExampleData({ localDemo: true })
    login = await startLocalDemoLogin()
    console.log(
      `Added ${createdPosts} example posts. Existing content and role changes are preserved.`,
    )
    if (login.managerUrl) console.log(`Manager login: ${login.managerUrl}`)
    else
      console.log(
        'Morgan no longer has the community-manager role. No manager login link was created. Restore it explicitly with pnpm auth:role grant opine-example-morgan community-manager if wanted.',
      )
    console.log(`Member login: ${login.memberUrl}`)
    console.log(`Manager queue: ${login.queueUrl}`)
    console.log(
      'Start the app separately with pnpm dev:local. Open a login link and confirm. Links are single-use and expire in 10 minutes; sessions last up to 2 hours. Keep this command running until you sign in; Ctrl-C closes it.',
    )
    timer = setTimeout(() => {
      void shutdown()
    }, loginWindowMs)
    process.once('SIGINT', () => {
      void shutdown()
    })
    process.once('SIGTERM', () => {
      void shutdown()
    })
  } catch {
    console.error(
      'Local seed failed. Check local PostgreSQL, migrations, and authentication settings.',
    )
    process.exitCode = 1
    await shutdown()
  }
}
