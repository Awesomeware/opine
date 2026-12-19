import { randomBytes, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { makeSignature } from 'better-auth/crypto'
import { createAuth } from '../layers/auth/server/auth.ts'
import { getUserRoles } from '../layers/auth/server/roles.ts'
import { session, user } from '../layers/auth/server/schema.ts'
import { inArray } from 'drizzle-orm'
import { moderationDemoUsers } from '../layers/feedback/server/example-moderation.ts'
import { getDatabase } from '../server/db/index.ts'

const loopbackHosts = ['localhost', '127.0.0.1', '[::1]']
const sessionSeconds = 2 * 60 * 60
export const loginWindowMs = 10 * 60 * 1000

export function validateLocalDemoEnvironment(environment: NodeJS.ProcessEnv) {
  if (environment.NODE_ENV === 'production') {
    throw new Error('Local demo login is unavailable in production.')
  }
  let database: URL
  let app: URL
  try {
    database = new URL(environment.DATABASE_URL ?? '')
    app = new URL(environment.BETTER_AUTH_URL ?? '')
  } catch {
    throw new Error('Set DATABASE_URL and BETTER_AUTH_URL to local development URLs.')
  }
  if (
    !['postgres:', 'postgresql:'].includes(database.protocol) ||
    !loopbackHosts.includes(database.hostname) ||
    database.search ||
    database.hash ||
    database.pathname.length < 2
  ) {
    throw new Error('DATABASE_URL must name a loopback PostgreSQL database without URL options.')
  }
  if (
    app.protocol !== 'http:' ||
    !loopbackHosts.includes(app.hostname) ||
    app.origin !== environment.BETTER_AUTH_URL
  ) {
    throw new Error('BETTER_AUTH_URL must be an HTTP loopback origin without a trailing slash.')
  }
  if (
    (environment.BETTER_AUTH_SECRET?.trim().length ?? 0) < 32 ||
    !environment.DISCORD_CLIENT_ID?.trim() ||
    !environment.DISCORD_CLIENT_SECRET?.trim()
  ) {
    throw new Error(
      'Set BETTER_AUTH_SECRET (at least 32 characters) and both Discord settings in .env. Local demo login accepts placeholder Discord credentials; use the same .env for the app.',
    )
  }
  return app
}

// This listener exists only while the local CLI runs. No application route can mint demo sessions.
export async function startLocalDemoLogin() {
  const app = validateLocalDemoEnvironment(process.env)
  const context = await createAuth().$context
  const roles = await getUserRoles('opine-example-morgan')
  const managerEnabled = roles.includes('community-manager')
  const choices = new Map<string, { userId: string; label: string; redirect: string }>()
  const memberPath = `/${randomBytes(32).toString('hex')}`
  const managerPath = managerEnabled ? `/${randomBytes(32).toString('hex')}` : null
  choices.set(memberPath, {
    userId: 'opine-example-alex',
    label: 'Alex (member)',
    redirect: '/feedback',
  })
  if (managerPath) {
    choices.set(managerPath, {
      userId: 'opine-example-morgan',
      label: 'Morgan (community manager)',
      redirect: '/feedback/review',
    })
  }
  const moderationAccounts = await getDatabase()
    .select({ id: user.id })
    .from(user)
    .where(
      inArray(
        user.id,
        moderationDemoUsers.map((account) => account.id),
      ),
    )
  const moderationPaths = moderationDemoUsers
    .filter((account) => moderationAccounts.some((existing) => existing.id === account.id))
    .map((account) => {
      const path = `/${randomBytes(32).toString('hex')}`
      choices.set(path, {
        userId: account.id,
        label: `${account.name} (moderation demo)`,
        redirect: '/feedback',
      })
      return { name: account.name, path }
    })
  let origin = ''
  const expiresAt = Date.now() + loginWindowMs
  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('Referrer-Policy', 'same-origin')
    response.setHeader(
      'Content-Security-Policy',
      `default-src 'none'; form-action 'self' ${app.origin}; frame-ancestors 'none'`,
    )
    const choice = choices.get(request.url ?? '')
    if (!choice || Date.now() >= expiresAt || request.headers.host !== new URL(origin).host) {
      response.writeHead(404).end('Login link unavailable.')
      return
    }
    if (request.method === 'GET') {
      response.setHeader('Content-Type', 'text/html; charset=utf-8')
      response.end(
        `<!doctype html><html lang="en"><meta charset="utf-8"><title>Opine local login</title><h1>Local demo login</h1><p>Sign in as ${choice.label}. This replaces your current Opine session in this browser.</p><form method="post"><button type="submit">Sign in</button></form></html>`,
      )
      return
    }
    if (request.method !== 'POST' || request.headers.origin !== origin) {
      response.writeHead(403).end('Use the confirmation form to sign in.')
      return
    }
    choices.delete(request.url!)
    try {
      // Resolve roles again so a revoked manager link cannot regain privileges.
      if (
        choice.userId === 'opine-example-morgan' &&
        !(await getUserRoles(choice.userId)).includes('community-manager')
      ) {
        response.writeHead(403).end('The demo manager role has been revoked.')
        return
      }
      const token = randomBytes(32).toString('hex')
      await getDatabase()
        .insert(session)
        .values({
          id: randomUUID(),
          token,
          userId: choice.userId,
          expiresAt: new Date(Date.now() + sessionSeconds * 1000),
        })
      const cookies: string[] = []
      // Better Auth would otherwise refresh this short session to its default lifetime.
      for (const [cookie, rawValue] of [
        [context.authCookies.sessionToken, token],
        [context.authCookies.dontRememberToken, 'true'],
      ] as const) {
        const value = encodeURIComponent(
          `${rawValue}.${await makeSignature(rawValue, context.secret)}`,
        )
        cookies.push(
          `${cookie.name}=${value}; Path=${cookie.attributes.path ?? '/'}; HttpOnly; SameSite=Lax; Max-Age=${sessionSeconds}`,
        )
      }
      response.setHeader('Set-Cookie', cookies)
      response.writeHead(303, { Location: new URL(choice.redirect, app).href }).end()
    } catch {
      response
        .writeHead(500)
        .end(
          'Unable to create local session. Rerun the seed command and check local configuration.',
        )
    }
  })
  server.listen(0, app.hostname === '[::1]' ? '::1' : app.hostname)
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Unable to start local login.')
  origin = `http://${app.hostname}:${address.port}`
  return {
    server,
    memberUrl: `${origin}${memberPath}`,
    managerUrl: managerPath ? `${origin}${managerPath}` : null,
    queueUrl: new URL('/feedback/review', app).href,
    moderationUrl: new URL('/feedback/moderation', app).href,
    moderationLogins: moderationPaths.map(({ name, path }) => ({ name, url: `${origin}${path}` })),
  }
}
