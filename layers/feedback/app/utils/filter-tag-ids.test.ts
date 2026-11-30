import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filterTagIds } from './filter-tag-ids.ts'

test('tag filters restore single, repeated and legacy URL selections', () => {
  assert.deepEqual(filterTagIds({}), [])
  const id = '00000000-0000-4000-8000-00000000000a'
  assert.deepEqual(filterTagIds({ tagIds: [id.toUpperCase(), id] }), [id])
  assert.deepEqual(filterTagIds({ tagIds: 'one' }), ['one'])
  assert.deepEqual(filterTagIds({ tagIds: ['one', 'two', 'one', null, ''] }), ['one', 'two'])
  assert.deepEqual(filterTagIds({ tagId: 'old' }), ['old'])
  assert.deepEqual(filterTagIds({ tagIds: ['new'], tagId: 'old' }), ['new'])
})
