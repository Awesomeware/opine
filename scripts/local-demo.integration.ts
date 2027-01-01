import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { eq } from 'drizzle-orm'
import { createAuth } from '../layers/auth/server/auth.ts'
import { getAccess } from '../layers/auth/server/access.ts'
import { setUserRole } from '../layers/auth/server/roles.ts'
import { session, user, userRole } from '../layers/auth/server/schema.ts'
import { feedbackPost } from '../layers/feedback/server/schema.ts'
import { seedExampleData } from '../layers/feedback/server/example-data.ts'
import { closeDatabase, getDatabase } from '../server/db/index.ts'
import { resetDatabase } from '../server/db/maintenance.ts'
import { loginWindowMs, startLocalDemoLogin } from './local-demo.ts'

assert.ok(process.env.OPINE_TEST_DATABASE_URL, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, process.env.OPINE_TEST_DATABASE_URL)
const databaseName = decodeURIComponent(new URL(process.env.DATABASE_URL!).pathname.slice(1))
after(closeDatabase)
afterEach(() => resetDatabase(databaseName))

test('demo confirmation creates genuine scoped sessions, rejects cross-origin POSTs and consumes links', async (t) => {
  const manager = { id: 'opine-example-morgan', name: 'Manager', email: 'manager@example.test' }
  const member = { id: 'opine-example-alex', name: 'Member', email: 'member@example.test' }
  const database = getDatabase()
  await database.insert(user).values([manager, member])
  await database.insert(userRole).values({ userId: manager.id, role: 'community-manager' })
  const login = await startLocalDemoLogin()
  t.after(() => new Promise<void>((resolve) => login.server.close(() => resolve())))
  assert.ok(login.managerUrl)
  const get = await fetch(login.managerUrl)
  assert.equal(get.status, 200)
  assert.equal(get.headers.get('set-cookie'), null)
  await get.text()
  assert.equal((await getDatabase().select().from(session)).length, 0)

  const rejected = await fetch(login.managerUrl, {
    method: 'POST',
    headers: { origin: 'http://evil.example' },
  })
  assert.equal(rejected.status, 403)
  await rejected.text()
  assert.equal((await getDatabase().select().from(session)).length, 0)

  for (const [url, id, roles, path] of [
    [login.managerUrl, manager.id, ['member', 'community-manager'], '/feedback/review'],
    [login.memberUrl, member.id, ['member'], '/feedback'],
  ] as const) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { origin: new URL(url).origin },
      redirect: 'manual',
    })
    assert.equal(response.status, 303)
    assert.equal(response.headers.get('location'), `${process.env.BETTER_AUTH_URL}${path}`)
    const cookies = response.headers.getSetCookie()
    assert.equal(cookies.length, 2)
    for (const cookie of cookies) assert.match(cookie, /HttpOnly; SameSite=Lax; Max-Age=7200/)
    const cookieHeader = cookies.map((cookie) => cookie.split(';')[0]).join('; ')
    const access = await getAccess(new Headers({ cookie: cookieHeader }))
    assert.equal(access?.user.id, id)
    assert.deepEqual(access?.roles, roles)
    const [stored] = await getDatabase().select().from(session).where(eq(session.userId, id))
    assert.ok(stored!.expiresAt.getTime() <= Date.now() + 2 * 60 * 60 * 1000)
    if (id === manager.id) {
      await getDatabase()
        .update(session)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(session.id, stored!.id))
      assert.equal(await getAccess(new Headers({ cookie: cookieHeader })), null)
    } else {
      const signOut = await createAuth().handler(
        new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-out`, {
          method: 'POST',
          headers: {
            cookie: cookieHeader,
            origin: process.env.BETTER_AUTH_URL!,
            'content-type': 'application/json',
          },
          body: '{}',
        }),
      )
      assert.equal(signOut.status, 200)
      const expiredCookies = signOut.headers.getSetCookie()
      for (const cookie of cookies) {
        const name = cookie.split('=')[0]!
        assert.ok(
          expiredCookies.some(
            (expired) => expired.startsWith(`${name}=`) && expired.includes('Max-Age=0'),
          ),
        )
      }
      assert.equal(await getAccess(new Headers({ cookie: cookieHeader })), null)
    }
    const reused = await fetch(url, {
      method: 'POST',
      headers: { origin: new URL(url).origin },
      redirect: 'manual',
    })
    assert.equal(reused.status, 404)
    await reused.text()
  }
})

test('demo login preserves revoked roles and expires unused links', async (t) => {
  const manager = { id: 'opine-example-morgan', name: 'Manager', email: 'manager@example.test' }
  const member = { id: 'opine-example-alex', name: 'Member', email: 'member@example.test' }
  const database = getDatabase()
  await database.insert(user).values([manager, member])
  await database.insert(userRole).values({ userId: manager.id, role: 'community-manager' })
  const login = await startLocalDemoLogin()
  t.after(() => new Promise<void>((resolve) => login.server.close(() => resolve())))
  assert.ok(login.managerUrl)
  await setUserRole(manager.id, 'community-manager', false, null)
  const revoked = await fetch(login.managerUrl, {
    method: 'POST',
    headers: { origin: new URL(login.managerUrl).origin },
    redirect: 'manual',
  })
  assert.equal(revoked.status, 403)
  await revoked.text()
  const second = await startLocalDemoLogin()
  t.after(() => new Promise<void>((resolve) => second.server.close(() => resolve())))
  assert.equal(second.managerUrl, null)
  const now = Date.now()
  t.mock.method(Date, 'now', () => now + loginWindowMs + 1)
  const expired = await fetch(login.memberUrl)
  assert.equal(expired.status, 404)
  await expired.text()
  assert.equal((await getDatabase().select().from(session)).length, 0)
})

test('local seed CLI adds scenarios, issues a working login and shuts down cleanly', async () => {
  const child = spawn(process.execPath, ['scripts/database.ts', 'seed', '--local'], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    env: { ...process.env, NODE_ENV: 'development' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const closed = once(child, 'close')
  try {
    const loginUrl = await new Promise<string>((resolve, reject) => {
      let output = ''
      const timeout = setTimeout(
        () => reject(new Error('Local seed CLI did not become ready.')),
        15_000,
      )
      child.stdout.on('data', (chunk: Buffer) => {
        output += chunk.toString()
        const match = output.match(/Manager login: (http:\/\/[^\s]+)/)
        if (match) {
          clearTimeout(timeout)
          resolve(match[1]!)
        }
      })
      child.once('error', (error) => {
        clearTimeout(timeout)
        reject(error)
      })
      child.once('close', () => {
        clearTimeout(timeout)
        reject(new Error('Local seed CLI exited before login.'))
      })
    })
    assert.ok((await getDatabase().select().from(feedbackPost)).length > 0)
    const response = await fetch(loginUrl, {
      method: 'POST',
      headers: { origin: new URL(loginUrl).origin },
      redirect: 'manual',
    })
    assert.equal(response.status, 303)
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; ')
    const access = await getAccess(new Headers({ cookie }))
    assert.ok(access?.roles.includes('community-manager'))
  } finally {
    child.kill('SIGINT')
    const [code] = await closed
    assert.equal(code, 0)
  }
})

test('local moderation login links select seeded restricted accounts without changing their restrictions', async (t) => {
  await seedExampleData({ localDemo: true })
  const { postingRestriction } = await import('../server/participation/schema.ts')
  const before = await getDatabase().select().from(postingRestriction)
  const login = await startLocalDemoLogin()
  t.after(() => new Promise<void>((resolve) => login.server.close(() => resolve())))
  assert.ok(login.moderationLogins.length > 0)
  for (const account of login.moderationLogins) {
    const response = await fetch(account.url, {
      method: 'POST',
      headers: { origin: new URL(account.url).origin },
      redirect: 'manual',
    })
    assert.equal(response.status, 303)
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; ')
    const access = await getAccess(new Headers({ cookie }))
    assert.ok(access)
    assert.ok(before.some((restriction) => restriction.userId === access.user.id))
    assert.deepEqual(access?.roles, ['member'])
  }
  assert.deepEqual(await getDatabase().select().from(postingRestriction), before)
})
