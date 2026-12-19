import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseModerationQuery } from './moderation-queries.ts'

test('moderation table filters default explicitly and preserve literal trimmed searches', () => {
  const defaults = parseModerationQuery({})
  assert.equal(defaults.userQuery, '')
  assert.equal(defaults.feedbackQuery, '')
  assert.equal(defaults.restriction, 'all')
  assert.equal(defaults.userSort, 'actions')
  const query = parseModerationQuery({
    userQuery: '  Avery_%  ',
    feedbackQuery: '  title_%  ',
    restriction: 'none',
    userSort: 'timeouts',
  })
  assert.equal(query.userQuery, 'Avery_%')
  assert.equal(query.feedbackQuery, 'title_%')
  assert.equal(query.restriction, 'none')
  assert.equal(query.userSort, 'timeouts')
  assert.equal(parseModerationQuery({ feedbackQuery: ' '.repeat(5) }).feedbackQuery, '')
  assert.equal(parseModerationQuery({ userQuery: 'x'.repeat(200) }).userQuery.length, 200)
})

test('moderation table filters reject unsupported enums and unsafe or oversized query shapes', () => {
  for (const input of [
    { restriction: 'expired' },
    { restriction: '' },
    { userSort: 'name' },
    { userSort: 'bans desc' },
    { userQuery: 'x'.repeat(201) },
    { feedbackQuery: 'x'.repeat(201) },
    { userQuery: '\0' },
    { feedbackQuery: '\0' },
    { userQuery: ['one', 'two'] },
    { feedbackQuery: 12 },
    { userSort: ['actions'] },
    { unknown: 'ignored' },
  ])
    assert.throws(() => parseModerationQuery(input))
  for (const restriction of ['all', 'none', 'timeout', 'ban'])
    assert.equal(parseModerationQuery({ restriction }).restriction, restriction)
  for (const userSort of ['actions', 'timeouts', 'bans'])
    assert.equal(parseModerationQuery({ userSort }).userSort, userSort)
})
