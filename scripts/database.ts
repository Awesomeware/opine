import 'dotenv/config'
import { sql } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../server/db/index.ts'
import { migrateDatabase, resetDatabase } from '../server/db/maintenance.ts'
import { seedExampleData } from '../layers/feedback/server/example-data.ts'
import { loginWindowMs, startLocalDemoLogin, validateLocalDemoEnvironment } from './local-demo.ts'

const [action, flag, confirmation, ...extra] = process.argv.slice(2)
const validArguments =
  (action === 'seed' &&
    (flag === undefined || flag === '--local') &&
    confirmation === undefined &&
    extra.length === 0) ||
  (action === 'reset' && flag === '--confirm' && !!confirmation && extra.length === 0)

const localDemo = action === 'seed' && flag === '--local'
let login: Awaited<ReturnType<typeof startLocalDemoLogin>> | undefined

// Refuse non-local targets and missing auth settings before migrations or inserts.
if (validArguments && localDemo) {
  try {
    validateLocalDemoEnvironment(process.env)
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Invalid local demo configuration.')
    process.exitCode = 1
  }
}

try {
  if (!validArguments) {
    console.error('Usage: pnpm db:seed [--local] | pnpm db:reset --confirm <database-name>')
    console.error(
      'Reset deletes all Opine data, including accounts, sessions, roles, and feedback.',
    )
    process.exitCode = 1
  } else if (!process.exitCode) {
    const target = new URL(process.env.DATABASE_URL ?? '')
    if (!['postgres:', 'postgresql:'].includes(target.protocol)) throw new Error('Invalid URL.')
    const name = decodeURIComponent(target.pathname.slice(1))
    if (!name) throw new Error('A database name is required.')
    // Reject a mistaken target before migrations or any data changes.
    if (action === 'reset' && confirmation !== name) {
      console.error(
        'Confirmation does not match the database name in DATABASE_URL. Nothing changed.',
      )
      process.exitCode = 1
    } else {
      console.log(
        `Database: ${JSON.stringify(name)} at ${JSON.stringify(target.hostname)}:${target.port || '5432'}`,
      )
      if (action === 'reset') {
        const actual = await getDatabase().execute(sql`select current_database() as name`)
        if (actual.rows[0]?.name !== confirmation)
          throw new Error('The connected database does not match the confirmation.')
      }
      // A clean-start schema upgrade may refuse existing prototype posts. Clear only
      // the confirmed database before migrating, without inserting a newer catalog
      // into its old schema. The matching application must be stopped by the operator.
      if (action === 'reset') await resetDatabase(confirmation!, { seedCatalog: false })
      await migrateDatabase()
      if (action === 'seed') {
        const { createdPosts } = await seedExampleData({ localDemo })
        console.log(
          createdPosts
            ? `Added ${createdPosts} example feedback posts. Open /feedback to browse them.`
            : 'Example feedback is already present. Existing content was preserved.',
        )
        if (localDemo) {
          login = await startLocalDemoLogin()
          if (login.managerUrl) console.log(`Manager login: ${login.managerUrl}`)
          else
            console.log(
              'Morgan no longer has the community-manager role. No manager login link was created. Restore it explicitly with pnpm auth:role grant opine-example-morgan community-manager if wanted.',
            )
          console.log(`Member login: ${login.memberUrl}`)
          console.log(`Manager queue: ${login.queueUrl}`)
          console.log(`Moderation workspace: ${login.moderationUrl}`)
          for (const account of login.moderationLogins)
            console.log(`${account.name} demo login: ${account.url}`)
          console.log(
            'Start the app separately with pnpm dev:local. Open a login link and confirm. Links are single-use and expire in 10 minutes; sessions last up to 2 hours. Keep this command running until you sign in; Ctrl-C closes it.',
          )
          await new Promise<void>((resolve) => {
            function finish() {
              clearTimeout(timer)
              process.off('SIGINT', finish)
              process.off('SIGTERM', finish)
              resolve()
            }
            const timer = setTimeout(finish, loginWindowMs)
            process.once('SIGINT', finish)
            process.once('SIGTERM', finish)
          })
        }
      } else {
        await resetDatabase(confirmation!)
        console.log(
          'All Opine data removed. Default topics are ready. Sign in again and reassign roles as needed.',
        )
        console.log('Run pnpm db:seed to add example feedback.')
      }
    }
  }
} catch {
  console.error(
    'Database command failed. Check DATABASE_URL, PostgreSQL availability, and migrations.',
  )
  process.exitCode = 1
} finally {
  if (login) await new Promise<void>((resolve) => login!.server.close(() => resolve()))
  await closeDatabase()
}
