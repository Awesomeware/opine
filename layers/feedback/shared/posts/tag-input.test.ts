import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateTagInput, validateTagEditInput } from './tag-input.ts'
import { validatePostInput } from './input.ts'
import { validatePostEditInput } from './input.ts'
const metadata = {
  description: 'Topic description',
  group: 'experience',
  templateKey: 'none',
  templateVersion: 1,
}
const post = { title: 'Title', description: 'Feedback' }
test('tags validate names and explicit versions without admitting client authority', () => {
  assert.deepEqual(validateTagInput({ ...metadata, name: ' $$$ ' }), {
    success: true,
    data: { ...metadata, name: '$$$' },
  })
  for (const name of ['', ' ', 'x'.repeat(41), '\0'])
    assert.equal(validateTagInput({ ...metadata, name }).success, false)
  assert.equal(validateTagInput({ ...metadata, name: 'Tag', isActive: true }).success, false)
  assert.equal(
    validateTagEditInput({ ...metadata, name: 'Tag', isActive: false, version: 1 }).success,
    true,
  )
  for (const version of [0, 1.5, '1', 2147483647])
    assert.equal(
      validateTagEditInput({ ...metadata, name: 'Tag', isActive: true, version }).success,
      false,
    )
})
test('classification is required on creation, preserved by omission on edit, and old tagIds are rejected', () => {
  assert.equal(validatePostInput(post).success, false)
  assert.equal(validatePostEditInput(post).success, true)
  for (const tagIds of [[], null, ['10000000-0000-4000-8000-000000000001']]) {
    assert.equal(validatePostInput({ ...post, tagIds }).success, false)
    assert.equal(validatePostEditInput({ ...post, tagIds }).success, false)
  }
})

test('tag icons trim, clear explicitly, preserve omission and reject invalid short text', () => {
  for (const icon of [' 🕹️ ', '👩‍💻', 'a'.repeat(16)]) {
    assert.deepEqual(validateTagInput({ ...metadata, name: 'Tag', icon }), {
      success: true,
      data: { ...metadata, name: 'Tag', icon: icon.trim() },
    })
  }
  for (const icon of ['', ' ', null]) {
    assert.deepEqual(
      validateTagEditInput({ ...metadata, name: 'Tag', icon, isActive: true, version: 1 }),
      {
        success: true,
        data: { ...metadata, name: 'Tag', icon: null, isActive: true, version: 1 },
      },
    )
  }
  assert.deepEqual(validateTagEditInput({ ...metadata, name: 'Tag', isActive: true, version: 1 }), {
    success: true,
    data: { ...metadata, name: 'Tag', isActive: true, version: 1 },
  })
  for (const icon of [42, {}, [], 'a'.repeat(17), 'x\0', 'x\ny']) {
    assert.deepEqual(validateTagInput({ ...metadata, name: 'Tag', icon }), {
      success: false,
      fieldErrors: { icon: 'Use up to 16 characters for the topic icon.' },
    })
  }
})

test('topic names can contain commas because filters use stable identifiers', () => {
  assert.equal(validateTagInput({ ...metadata, name: 'Combat, tactics' }).success, true)
})
