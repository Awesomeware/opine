import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createAuth } from './auth.ts'
import { closeDatabase } from '../../../server/db/index.ts'

test('authentication initialization rejects missing mandatory settings without exposing values', async () => {
  const settings = {
    BETTER_AUTH_URL: 'http://localhost:3000',
    BETTER_AUTH_SECRET: 'test-secret-with-more-than-thirty-two-characters',
    DISCORD_CLIENT_ID: 'test-client',
    DISCORD_CLIENT_SECRET: 'test-client-secret',
    DATABASE_URL: 'postgresql://localhost/unused',
  }
  const before = { ...process.env }
  try {
    Object.assign(process.env, settings)
    for (const name of Object.keys(settings).filter((name) => name !== 'DATABASE_URL')) {
      delete process.env[name]
      assert.throws(createAuth, new RegExp(`${name} is required`))
      Object.assign(process.env, settings)
    }
    process.env.BETTER_AUTH_URL = 'secret-invalid-url'
    assert.throws(createAuth, (error: Error) => !error.message.includes('secret-invalid-url'))
  } finally {
    for (const name of Object.keys(settings)) {
      if (before[name] === undefined) delete process.env[name]
      else process.env[name] = before[name]
    }
    await closeDatabase()
  }
})
