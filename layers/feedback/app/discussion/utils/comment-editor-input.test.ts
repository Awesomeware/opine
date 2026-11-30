import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commentEditInput } from './comment-editor-input.ts'

test('comment edits send selected classification and omit only legacy classification', () => {
  const form = { body: 'Comment', type: 'question' as const }
  const unchanged = commentEditInput(form)
  assert.ok(unchanged.success)
  assert.equal(unchanged.data.type, 'question')

  const legacy = commentEditInput({ ...form, type: '' })
  assert.ok(legacy.success)
  assert.equal('type' in legacy.data, false)

  const changed = commentEditInput(form)
  assert.ok(changed.success)
  assert.equal(changed.data.type, 'question')
})
