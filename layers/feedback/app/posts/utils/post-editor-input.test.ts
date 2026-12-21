import assert from 'node:assert/strict'
import { test } from 'node:test'
import { postEditInput, emptyClassification, type PostForm } from './post-editor-input.ts'

const post: PostForm = {
  title: 'Title',
  description: 'Feedback',
  classification: {
    primaryTopicId: '00000000-0000-4000-8000-000000000001',
    intent: 'experience',
    templateKey: 'none',
    templateVersion: 1,
    details: {},
  },
}

test('post edits send only current form fields and complete classification', () => {
  const result = postEditInput(post)
  assert.ok(result.success)
  assert.deepEqual(result.data, post)
})
test('a new draft never silently selects a topic or intent', () => {
  const result = postEditInput({ ...post, classification: emptyClassification() })
  assert.equal(result.success, false)
})
