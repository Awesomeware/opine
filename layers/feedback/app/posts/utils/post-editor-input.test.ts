import assert from 'node:assert/strict'
import { test } from 'node:test'
import { postEditInput, emptyClassification, type PostForm } from './post-editor-input.ts'

const post: PostForm = {
  title: 'Title',
  description: 'Feedback',
  desiredImprovement: '',
  classification: {
    primaryTopicId: '00000000-0000-4000-8000-000000000001',
    relatedTopicIds: [],
    intent: 'experience',
    templateKey: 'none',
    templateVersion: 1,
    details: {},
  },
}

test('post edits send complete classification and explicitly clear related topics', () => {
  const result = postEditInput(post)
  assert.ok(result.success)
  assert.deepEqual(result.data.classification, post.classification)
  assert.equal(result.data.desiredImprovement, null)
})
test('a new draft never silently selects a topic or intent', () => {
  const result = postEditInput({ ...post, classification: emptyClassification() })
  assert.equal(result.success, false)
})
