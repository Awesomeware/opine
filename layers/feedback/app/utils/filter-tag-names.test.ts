import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filterTagNames } from './filter-tag-names.ts'

test('tag filters restore single and comma-separated URL selections', () => {
  assert.deepEqual(filterTagNames(undefined), [])
  assert.deepEqual(filterTagNames(''), [])
  assert.deepEqual(filterTagNames('one'), ['one'])
  assert.deepEqual(filterTagNames('one,two,one'), ['one', 'two'])

  assert.deepEqual(filterTagNames(' Gameplay, COMBAT,gameplay '), ['gameplay', 'combat'])
})

test('tag filters do not support repeated or non-string query values', () => {
  assert.deepEqual(filterTagNames(['one', 'two']), [])
  assert.deepEqual(filterTagNames(null), [])
  assert.deepEqual(filterTagNames({ tagId: 'old' }), [])
})
