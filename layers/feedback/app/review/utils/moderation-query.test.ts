import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  parseModerationQuery,
  serializeModerationQuery,
  moderationQueryKey,
} from './moderation-query.ts'

const id = '11111111-2222-4333-8444-555555555555'
const cursorFor = (createdAt = '2026-12-19T10:00:00.000Z', value = id) =>
  Buffer.from(JSON.stringify({ id: value, createdAt })).toString('base64url')

test('moderation defaults are omitted from canonical copied URLs', () => {
  const defaults = parseModerationQuery({})
  assert.equal(defaults.tab, 'users')
  assert.equal(defaults.direction, 'next')
  assert.deepEqual(serializeModerationQuery(defaults), {})
  assert.deepEqual(
    serializeModerationQuery(
      parseModerationQuery({
        tab: 'users',
        userSort: 'actions',
        restriction: 'all',
        showDeleted: 'false',
        userOffset: '00',
        direction: 'next',
      }),
    ),
    {},
  )
})

test('moderation links round-trip all filters and independent table pages', () => {
  const query = {
    tab: 'events',
    days: '7',
    showDeleted: 'true',
    userQuery: 'Avery',
    restriction: 'ban',
    userSort: 'bans',
    feedbackQuery: 'Combat UI',
    userOffset: '25',
    feedbackOffset: '50',
    postId: id,
    targetUserId: 'account-with-non-uuid-id',
    action: 'user.banned',
    cursor: cursorFor(),
    direction: 'previous',
  }
  assert.deepEqual(serializeModerationQuery(parseModerationQuery(query)), query)
  const changedTab = { ...parseModerationQuery(query), tab: 'feedback' as const }
  assert.deepEqual(serializeModerationQuery(changedTab), { ...query, tab: 'feedback' })
})

test('invalid and repeated scalar parameters safely normalize without discarding valid neighbors', () => {
  const values = {
    tab: ['users', 'events'],
    days: '90',
    showDeleted: ['true', 'true'],
    restriction: 'forever',
    userSort: 'name',
    userQuery: 'x'.repeat(201),
    feedbackQuery: 'bad\0text',
    userOffset: '-25',
    feedbackOffset: '1000001',
    targetUserId: ['first', 'second'],
    postId: 'invalid',
    action: 'user.deleted',
    cursor: {},
    direction: 'backwards',
  }
  assert.deepEqual(serializeModerationQuery(parseModerationQuery(values)), {})
  assert.deepEqual(
    serializeModerationQuery(
      parseModerationQuery({ ...values, days: '30', feedbackQuery: '  literal_% text  ' }),
    ),
    {
      days: '30',
      feedbackQuery: 'literal_% text',
    },
  )
  assert.equal(parseModerationQuery({ userOffset: '1', feedbackOffset: '26' }).userOffset, 0)
  assert.equal(parseModerationQuery({ userOffset: '1', feedbackOffset: '26' }).feedbackOffset, 0)
  for (const key of Object.keys(
    serializeModerationQuery(
      parseModerationQuery({
        tab: 'events',
        days: '7',
        showDeleted: 'true',
        restriction: 'none',
        userSort: 'timeouts',
        userQuery: 'one',
        feedbackQuery: 'two',
        userOffset: '25',
        feedbackOffset: '25',
        postId: id,
        targetUserId: id,
        action: 'user.banned',
        cursor: cursorFor(),
        direction: 'previous',
      }),
    ),
  )) {
    const parsed = parseModerationQuery({ [key]: ['one', 'two'] })
    assert.deepEqual(serializeModerationQuery(parsed), {}, `duplicate ${key}`)
  }
})

test('event cursor and direction are validated as one page position', () => {
  const valid = cursorFor()
  assert.deepEqual(
    serializeModerationQuery(parseModerationQuery({ cursor: valid, direction: 'next' })),
    { cursor: valid },
  )
  for (const cursor of [
    '',
    'not-json',
    '!invalid',
    'a'.repeat(257),
    cursorFor('2026-02-31T10:00:00.000Z'),
    cursorFor('0000-01-01T00:00:00.000Z'),
    cursorFor('2026-12-19T10:00:00Z'),
    cursorFor(undefined, 'not-a-uuid'),
  ]) {
    assert.equal(parseModerationQuery({ cursor, direction: 'previous' }).cursor, '')
    assert.equal(parseModerationQuery({ cursor, direction: 'previous' }).direction, 'next')
  }
  assert.equal(parseModerationQuery({ cursor: valid, direction: ['next', 'previous'] }).cursor, '')
  assert.equal(parseModerationQuery({ cursor: valid, direction: 'bad' }).cursor, '')
  assert.equal(parseModerationQuery({ direction: 'previous' }).cursor, '')
})

test('canonical comparison ignores key order but detects repeated, unknown and default values', () => {
  assert.equal(
    moderationQueryKey({ tab: 'events', days: '7' }),
    moderationQueryKey({ days: '7', tab: 'events' }),
  )
  for (const raw of [
    { tab: ['users', 'users'] },
    { tab: 'users' },
    { unknown: 'value' },
    { cursor: 'bad' },
  ]) {
    assert.notEqual(
      moderationQueryKey(raw),
      moderationQueryKey(serializeModerationQuery(parseModerationQuery(raw))),
    )
  }
})
