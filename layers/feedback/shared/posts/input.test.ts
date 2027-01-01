import assert from 'node:assert/strict'
import { test } from 'node:test'
import { postLimits, validatePostInput, validatePostEditInput } from './input.ts'

const input = {
  classification: {
    gameId: 'eqlegends',
    topicId: 'general',
    intent: 'experience',
    details: {},
  },
  title: 'Title',
  description: 'Feedback',
}

test('feedback input normalizes required content and rejects malformed or forged fields', () => {
  const content = { ...input, title: ' A better map ', description: ' I get lost. ' }
  assert.deepEqual(validatePostInput(content), {
    success: true,
    data: { ...content, title: 'A better map', description: 'I get lost.' },
  })
  for (const value of [
    null,
    [],
    'text',
    { ...input, title: '\n\t' },
    { ...input, description: 123 },
    { ...input, unexpected: {} },
    { ...input, authorId: 'someone-else' },
    { ...input, status: 'planned' },
  ]) {
    assert.equal(validatePostInput(value).success, false)
  }
  for (const field of ['title', 'description'] as const) {
    assert.equal(validatePostInput({ ...input, [field]: 'a\0b' }).success, false)
    assert.equal(
      validatePostInput({ ...input, [field]: 'a'.repeat(postLimits[field]) }).success,
      true,
    )
    const result = validatePostInput({ ...input, [field]: 'a'.repeat(postLimits[field] + 1) })
    assert.equal(result.success, false)
    if (!result.success) assert.ok(result.fieldErrors[field])
  }
})

test('post edits reject forged actor and workflow fields', () => {
  const edit = { title: ' Title ', description: ' Feedback ' }
  assert.deepEqual(validatePostEditInput(edit), {
    success: true,
    data: { title: 'Title', description: 'Feedback' },
  })
  for (const extra of [{ status: 'delivered' }, { authorId: 'forged' }, { version: 1 }])
    assert.equal(validatePostEditInput({ ...edit, ...extra }).success, false)
})

test('unexpected post and classification keys reject empty or null create and edit values', () => {
  for (const validate of [validatePostInput, validatePostEditInput]) {
    for (const value of ['extra value', '', null, []]) {
      assert.equal(validate({ ...input, unexpected: value }).success, false)
      assert.equal(
        validate({ ...input, classification: { ...input.classification, unexpected: value } })
          .success,
        false,
      )
    }
  }
})
