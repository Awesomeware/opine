import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPublicId } from './public-id.ts'

test('public IDs fit the twelve-character URL contract', () => {
  const actual = createPublicId()
  assert.match(actual, /^[A-Za-z0-9_-]{12}$/)
})
