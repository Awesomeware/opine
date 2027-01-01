import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Client } from 'pg'

/** Create an empty, isolated database inside the suite container. */
export async function withTestDatabase(run: (database: Client) => Promise<void>) {
  const databaseUrl = process.env.OPINE_TEST_DATABASE_URL
  assert.ok(databaseUrl, 'Run with pnpm test:integration.')
  assert.equal(process.env.DATABASE_URL, databaseUrl)
  const name = `opine_test_${randomUUID().replaceAll('-', '')}`
  const control = new Client({ connectionString: databaseUrl })
  const url = new URL(databaseUrl)
  url.pathname = `/${name}`
  const isolated = new Client({ connectionString: url.toString() })
  let created = false
  try {
    await control.connect()
    await control.query(`create database "${name}"`)
    created = true
    await isolated.connect()
    await run(isolated)
  } finally {
    try {
      await isolated.end()
      if (created) await control.query(`drop database "${name}"`)
    } finally {
      await control.end()
    }
  }
}
