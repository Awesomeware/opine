import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filterValues } from './filter-values.ts'

test('tag filters restore single and comma-separated URL selections', () => {
  assert.deepEqual(filterValues(undefined), [])
  assert.deepEqual(filterValues(''), [])
  assert.deepEqual(filterValues('one'), ['one'])
  assert.deepEqual(filterValues('one,two,one'), ['one', 'two'])

  assert.deepEqual(filterValues(' Gameplay, COMBAT,gameplay '), ['gameplay', 'combat'])
})

test('tag filters do not support repeated or non-string query values', () => {
  assert.deepEqual(filterValues(['one', 'two']), [])
  assert.deepEqual(filterValues(null), [])
  assert.deepEqual(filterValues({ tagId: 'old' }), [])
})
