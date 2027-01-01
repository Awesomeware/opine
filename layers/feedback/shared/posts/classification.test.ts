import assert from 'node:assert/strict'
import { test } from 'node:test'
import { feedbackIntents, validateClassification } from './classification.ts'
import { selectedGame, topics } from '../games/index.ts'
import { validatePostInput, validatePostEditInput } from './input.ts'

const base = {
  gameId: selectedGame.id,
  topicId: topics[0]!.id,
  intent: feedbackIntents[0]!.value,
  details: {},
}

test('classification requires every public contract field', () => {
  for (const key of Object.keys(base)) {
    const input = Object.fromEntries(Object.entries(base).filter(([field]) => field !== key))
    const actual = validateClassification(input)
    assert.equal(actual.success, false, `Missing ${key}`)
    if (!actual.success) assert.ok(actual.fieldErrors.classification)
  }
})

test('classification rejects unsupported game, topic and intent identifiers', () => {
  for (const key of ['gameId', 'topicId', 'intent']) {
    const actual = validateClassification({ ...base, [key]: 'unsupported-test-value' })
    assert.equal(actual.success, false, key)
    if (!actual.success) assert.ok(actual.fieldErrors.classification)
  }
})

test('create and edit reject unknown details even when their values are empty', () => {
  const expected = {
    success: false,
    fieldErrors: { classification: 'Remove details that do not apply to this topic or intent.' },
  }
  for (const value of ['Value', '', null, []]) {
    const input = {
      title: 'Feedback',
      description: 'Body',
      classification: { ...base, details: { 'unknown-test-field': value } },
    }
    for (const validate of [validatePostInput, validatePostEditInput]) {
      assert.deepEqual(validate(input), expected)
    }
  }
})

test('declared detail fields remain writable independently of intent', () => {
  for (const topic of topics) {
    const details = Object.fromEntries(
      topic.fields.map((field) => [
        field.key,
        field.kind === 'choice' ? field.options[0]! : field.kind === 'names' ? ['Name'] : 'Value',
      ]),
    )
    for (const intent of feedbackIntents) {
      const input = { ...base, topicId: topic.id, intent: intent.value, details }
      assert.deepEqual(validateClassification(input), { success: true, data: input })
    }
  }
})

test('classification rejects unexpected contract keys regardless of their value', () => {
  const expected = {
    success: false,
    fieldErrors: { classification: 'Unexpected classification fields.' },
  }
  for (const value of ['Unexpected value', '', null, 0, []]) {
    assert.deepEqual(validateClassification({ ...base, unexpected: value }), expected)
  }
})

test('author-supplied names are trimmed and bounded by their field definition', () => {
  const topic = topics.find((topic) => topic.fields.some((field) => field.kind === 'names'))!
  const field = topic.fields.find((field) => field.kind === 'names')!
  const input = { ...base, topicId: topic.id, details: { [field.key]: ['  Example ', ''] } }
  const expected = { ...input, details: { [field.key]: ['Example'] } }
  assert.deepEqual(validateClassification(input), { success: true, data: expected })

  for (const value of [
    'Example',
    Array(6).fill('Name'),
    ['x'.repeat(field.maxLength + 1)],
    ['bad\0text'],
  ]) {
    const actual = validateClassification({ ...input, details: { [field.key]: value } })
    assert.equal(actual.success, false)
    if (!actual.success) assert.ok(actual.fieldErrors.classification)
  }
})

test('choice details accept configured options and omit empty optional selections', () => {
  const topic = topics.find((topic) => topic.fields.some((field) => field.kind === 'choice'))!
  const field = topic.fields.find((field) => field.kind === 'choice')!
  const input = { ...base, topicId: topic.id, details: { [field.key]: field.options[0]! } }
  assert.deepEqual(validateClassification(input), { success: true, data: input })
  assert.deepEqual(validateClassification({ ...input, details: { [field.key]: ' ' } }), {
    success: true,
    data: { ...input, details: {} },
  })
})

test('choice details reject unknown options, wrong shapes and excessive selections', () => {
  const topic = topics.find((topic) =>
    topic.fields.some((field) => field.kind === 'choice' && field.options.length > field.limit),
  )!
  const field = topic.fields.find(
    (field) => field.kind === 'choice' && field.options.length > field.limit,
  )!
  assert.ok(field.kind === 'choice')
  for (const value of [
    'unsupported-test-option',
    [field.options[0]],
    field.options.slice(0, field.limit + 1).join(' / '),
    'x'.repeat(field.maxLength + 1),
    '\0',
  ]) {
    const actual = validateClassification({
      ...base,
      topicId: topic.id,
      details: { [field.key]: value },
    })
    assert.equal(actual.success, false)
    if (!actual.success) assert.ok(actual.fieldErrors.classification)
  }
})
