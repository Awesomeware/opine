import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPublicId } from './public-id.ts'

test('public IDs contain twelve URL-safe characters and nine random bytes', () => {
  const ids = Array.from({ length: 1000 }, createPublicId)
  for (const id of ids) {
    assert.match(id, /^[A-Za-z0-9_-]{12}$/)
    assert.equal(Buffer.from(id, 'base64url').length, 9)
  }
  assert.equal(new Set(ids).size, ids.length)
})
