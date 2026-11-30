import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateReviewInput } from './private-input.ts'

test('private review writes require an explicit checkpoint and reject extra fields', () => {
  const valid = { version: 1, latestCommentId: null, reviewed: true }
  assert.deepEqual(validateReviewInput(valid), { success: true, data: valid })
  const withComment = { ...valid, latestCommentId: '00000000-0000-4000-8000-000000000001' }
  assert.deepEqual(validateReviewInput(withComment), { success: true, data: withComment })
  for (const invalid of [
    { ...valid, version: 0 },
    { ...valid, reviewed: 'true' },
    { ...valid, latestCommentId: 'invalid' },
    { ...valid, latestCommentId: undefined },
    { ...valid, reviewedBy: 'client-selected' },
  ]) {
    assert.equal(validateReviewInput(invalid).success, false)
  }
})
