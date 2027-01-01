import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateCommentInput, validateCommentEditInput, validateReactionInput } from './input.ts'

test('comment content is trimmed and rejects invalid bodies or forged fields', () => {
  assert.deepEqual(validateCommentInput({ body: '  Useful feedback  ', type: 'context' }), {
    success: true,
    data: { body: 'Useful feedback', type: 'context' },
  })
  for (const body of ['', 'a'.repeat(10001), 'bad\0text']) {
    const result = validateCommentInput({ body, type: 'context' })
    assert.equal(result.success, false)
    if (!result.success) assert.deepEqual(Object.keys(result.fieldErrors), ['body'])
  }
  for (const input of [{ body: 'ok', type: 'context', authorId: 'forged' }, null]) {
    const result = validateCommentInput(input)
    assert.equal(result.success, false)
    if (!result.success) assert.ok(result.fieldErrors.form)
  }
  assert.equal(validateCommentInput({ body: 'a'.repeat(10000), type: 'context' }).success, true)
})

test('comment edits reject unsupported version metadata', () => {
  const result = validateCommentEditInput({ body: 'updated', version: 1 })
  assert.equal(result.success, false)
})

test('body-only comment edits preserve the existing contribution type', () => {
  assert.deepEqual(validateCommentEditInput({ body: ' updated ' }), {
    success: true,
    data: { body: 'updated' },
  })
})

test('reactions accept explicit choices and reject forged actor fields', () => {
  for (const kind of ['agree', 'disagree', null])
    assert.deepEqual(validateReactionInput({ kind }), { success: true, data: { kind } })
  for (const input of [{ kind: 'support' }, {}, { kind: null, userId: 'forged' }])
    assert.equal(validateReactionInput(input).success, false)
})

test('contribution types require an explicit supported choice when supplied', () => {
  for (const type of ['context', 'different_view', 'suggestion', 'same_experience', 'discussion']) {
    assert.deepEqual(validateCommentInput({ body: ' Details ', type }), {
      success: true,
      data: { body: 'Details', type },
    })
    assert.deepEqual(validateCommentEditInput({ body: ' Details ', type }), {
      success: true,
      data: { body: 'Details', type },
    })
  }
  assert.equal(validateCommentInput({ body: 'Details' }).success, false)
  for (const type of [null, undefined, '', 'question', 'official', ['question']]) {
    assert.equal(validateCommentInput({ body: 'Details', type }).success, false)
    assert.equal(validateCommentEditInput({ body: 'Details', type }).success, false)
  }
})
