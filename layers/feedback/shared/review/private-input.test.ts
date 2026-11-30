import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateBulkReviewInput, validateReviewInput } from './private-input.ts'

test('private labels accept explicit values and clearing without workflow metadata', () => {
  for (const label of [null, 'needs_action', 'resolved']) {
    assert.deepEqual(validateReviewInput({ label }), { success: true, data: { label } })
  }
  for (const invalid of [
    {},
    { label: 'reviewed' },
    { label: true },
    { label: null, reviewed: true },
    { label: null, latestCommentId: null },
    { label: null, version: 1 },
  ]) {
    assert.equal(validateReviewInput(invalid).success, false)
  }
})

test('bulk labels require bounded public IDs and normalize duplicate selections', () => {
  const valid = { label: 'resolved', postIds: ['PostPublic01'] }
  assert.deepEqual(validateBulkReviewInput(valid), { success: true, data: valid })
  assert.deepEqual(
    validateBulkReviewInput({ ...valid, postIds: ['PostPublic01', 'PostPublic01'] }),
    { success: true, data: valid },
  )
  for (const postIds of [
    [],
    ['bad'],
    ['00000000-0000-4000-8000-000000000001'],
    null,
    Array(101).fill('PostPublic01'),
  ]) {
    assert.equal(validateBulkReviewInput({ ...valid, postIds }).success, false)
  }
  assert.equal(validateBulkReviewInput({ ...valid, actorId: 'forged' }).success, false)
})
