import assert from 'node:assert/strict'
import { test } from 'node:test'
import { postLimits, validatePostInput, validatePostEditInput } from './input.ts'

const input = {
  classification: {
    primaryTopicId: '10000000-0000-4000-8000-000000000014',
    intent: 'experience',
    templateKey: 'none',
    templateVersion: 1,
    details: {},
  },
  title: ' A better map ',
  description: ' I get lost. ',
}

test('feedback input normalizes optional text and rejects malformed or forged fields', () => {
  assert.deepEqual(validatePostInput(input), {
    success: true,
    data: { ...input, title: 'A better map', description: 'I get lost.' },
  })
  for (const value of [
    null,
    [],
    'text',
    { ...input, title: '\n\t' },
    { ...input, description: 123 },
    { ...input, desiredImprovement: {} },
    { ...input, categoryId: 'not-a-uuid' },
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

test('post edits preserve author ownership and reject workflow fields', () => {
  const edit = { title: ' Title ', description: ' Feedback ' }
  assert.deepEqual(validatePostEditInput(edit), {
    success: true,
    data: { title: 'Title', description: 'Feedback' },
  })
  for (const extra of [
    { categoryId: 'forged' },
    { status: 'delivered' },
    { authorId: 'forged' },
    { version: 1 },
  ])
    assert.equal(validatePostEditInput({ ...edit, ...extra }).success, false)
})

test('retired top-level and classification fields reject even empty or null create and edit values', () => {
  for (const validate of [validatePostInput, validatePostEditInput]) {
    for (const value of ['Old suggestion', '', null, []]) {
      assert.equal(validate({ ...input, desiredImprovement: value }).success, false)
      assert.equal(
        validate({ ...input, classification: { ...input.classification, relatedTopicIds: value } })
          .success,
        false,
      )
    }
  }
})
