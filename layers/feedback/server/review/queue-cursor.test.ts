import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseReviewInput } from '../common/list-input.ts'

const id = '00000000-0000-4000-8000-000000000001'
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

test('review cursors bind stable values to the selected sort and reject malformed positions', () => {
  assert.equal(parseReviewInput({}).sort, 'oldest')
  for (const sort of ['oldest', 'newest_activity', 'most_comments'] as const) {
    const position = { id, sort, value: sort === 'most_comments' ? 3 : '2026-01-01T00:00:00.000Z' }
    assert.deepEqual(parseReviewInput({ sort, cursor: encode(position) }).cursor, position)
    assert.throws(() => parseReviewInput({ sort, cursor: encode({ ...position, id: 'bad' }) }))
    assert.throws(() => parseReviewInput({ sort, cursor: encode({ ...position, value: -1 }) }))
    assert.throws(() => parseReviewInput({ sort, cursor: encode({ ...position, sort: 'wrong' }) }))
  }
  assert.deepEqual(
    parseReviewInput({
      sort: 'most_comments',
      cursor: encode({ id, sort: 'most_comments', value: null }),
    }).cursor,
    { id, sort: 'most_comments', value: null },
  )
  for (const query of [
    { sort: 'unknown' },
    { sort: ['oldest'] },
    { cursor: 'bad' },
    { limit: '51' },
    { queue: 'reviewed' },
    { queue: 'awaiting_review' },
    { followUp: 'true' },
  ])
    assert.throws(() => parseReviewInput(query))
})

test('comment count cursors reject values beyond the database integer range', () => {
  assert.throws(() =>
    parseReviewInput({
      sort: 'most_comments',
      cursor: encode({ id, sort: 'most_comments', value: 2147483648 }),
    }),
  )
})
