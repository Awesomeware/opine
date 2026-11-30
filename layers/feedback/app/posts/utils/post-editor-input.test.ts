import assert from 'node:assert/strict'
import { test } from 'node:test'
import { postEditInput } from './post-editor-input.ts'

const tagId = '00000000-0000-4000-8000-000000000001'
const post = {
  title: 'Title',
  description: 'Feedback',
  desiredImprovement: '',
  tagIds: [],
}

test('post edits send selected tags and explicitly clear removed tags', () => {
  const unchanged = postEditInput({ ...post, tagIds: [tagId] })
  assert.ok(unchanged.success)
  assert.deepEqual(unchanged.data.tagIds, [tagId])

  const cleared = postEditInput(post)
  assert.ok(cleared.success)
  assert.deepEqual(cleared.data.tagIds, [])

  const added = postEditInput({ ...post, tagIds: [tagId] })
  assert.ok(added.success)
  assert.deepEqual(added.data.tagIds, [tagId])
})
