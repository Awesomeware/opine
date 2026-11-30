import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateLocalDemoEnvironment } from './local-demo.ts'

const environment = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://demo:password@localhost:5432/opine',
  BETTER_AUTH_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'local-secret-with-at-least-32-characters',
  DISCORD_CLIENT_ID: 'local-placeholder',
  DISCORD_CLIENT_SECRET: 'local-placeholder',
}

test('local demo accepts explicit loopback development origins', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    assert.equal(
      validateLocalDemoEnvironment({
        ...environment,
        DATABASE_URL: `postgresql://demo:password@${host}:5432/opine`,
        BETTER_AUTH_URL: `http://${host}:3000`,
      }).hostname,
      host,
    )
  }
})

test('local demo rejects production, remote targets, database host overrides and incomplete auth', () => {
  const invalid = [
    { NODE_ENV: 'production' },
    { DATABASE_URL: 'postgresql://demo:password@db.example.com/opine' },
    { DATABASE_URL: 'postgresql://demo:password@localhost/opine?host=db.example.com' },
    { DATABASE_URL: 'postgresql://demo:password@localhost/' },
    { DATABASE_URL: 'invalid' },
    { BETTER_AUTH_URL: 'https://localhost:3000' },
    { BETTER_AUTH_URL: 'http://remote.example.com:3000' },
    { BETTER_AUTH_URL: 'http://localhost:3000/' },
    { BETTER_AUTH_URL: 'http://name:password@localhost:3000' },
    { BETTER_AUTH_SECRET: 'short' },
    { DISCORD_CLIENT_ID: '' },
    { DISCORD_CLIENT_SECRET: '' },
  ]
  for (const override of invalid) {
    assert.throws(() => validateLocalDemoEnvironment({ ...environment, ...override }))
  }
})
