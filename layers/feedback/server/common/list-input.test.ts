import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  parseListInput,
  parseCommentListInput,
  parseReviewInput,
  parseDiscussionListInput,
  parseNotificationListInput,
} from './list-input.ts'

test('list requests bound filters and page sizes and reject malformed cursors', () => {
  const cursor = {
    createdAt: '2026-01-01T12:00:00.123Z',
    id: '00000000-0000-4000-8000-000000000001',
  }
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  assert.deepEqual(
    parseListInput({
      q: ' map ',
      status: 'new',
      tags: ' Gameplay ',
      limit: '2',
      cursor: encode(cursor),
    }),
    {
      q: 'map',
      tags: ['gameplay'],
      status: 'new',
      limit: 2,
      cursor,
    },
  )
  for (const query of [
    { q: 'a\0b' },
    { cursor: encode({ ...cursor, createdAt: '0000-01-01T00:00:00.000Z' }) },
    { q: ['map', 'combat'] },
    { q: 'x'.repeat(201) },
    { tagId: '../general' },
    { status: 'hidden' },
    { limit: '0' },
    { limit: '51' },
    { limit: '1.5' },
    { limit: '1e1' },
    { cursor: 'invalid' },
    { cursor: encode({ ...cursor, createdAt: '2026-02-31T12:00:00.123Z' }) },
    { cursor: encode({ ...cursor, id: 'invalid' }) },
    { cursor: 'x'.repeat(257) },
    { sort: 'random' },
  ]) {
    assert.throws(() => parseListInput(query))
  }
})

test('discussion filters accept only one declared contribution type and bounded pagination', () => {
  assert.deepEqual(parseCommentListInput({ type: 'question', limit: '2' }), {
    type: 'question',
    limit: 2,
    cursor: undefined,
  })
  assert.deepEqual(parseCommentListInput({}), { cursor: undefined, limit: 20 })
  for (const query of [
    { type: ['question', 'suggestion'] },
    { type: 'official' },
    { type: '' },
    { type: null },
    { type: undefined },
    { tagId: '00000000-0000-4000-8000-000000000001' },
    { limit: '51' },
    { cursor: 'bad' },
  ])
    assert.throws(() => parseCommentListInput(query))
})

test('public and review filters parse one comma-separated tag set', () => {
  const first = 'gameplay'
  const second = 'ui'
  for (const parse of [parseListInput, parseReviewInput]) {
    assert.deepEqual(parse({ tags: first }).tags, [first])
    assert.deepEqual(parse({ tags: `${first},${second},${first.toUpperCase()}` }).tags, [
      first,
      second,
    ])
    assert.equal(parse({}).tags, undefined)
    assert.deepEqual(parse({ tags: ' Gameplay , UI ' }).tags, ['gameplay', 'ui'])
    assert.deepEqual(parse({ tags: 'user interface' }).tags, ['user interface'])
    assert.throws(() => parse({ tagIds: first }), /Invalid (feedback|review) filters/)
    assert.deepEqual(parse({ tags: Array(100).fill(first).join(',') }).tags, [first])
    for (const tags of [
      [first],
      [first, second],
      [],
      null,
      undefined,
      { id: first },
      '',
      `${first},`,
      `,${first}`,
      `${first},,${second}`,
      `${first},${'x'.repeat(41)}`,
      `${first},bad\0tag`,
      Array(101).fill(first).join(','),
    ]) {
      assert.throws(() => parse({ tags }), { message: 'Invalid tags.' })
    }
    assert.throws(() => parse({ tagId: first }), /Invalid (feedback|review) filters/)
    assert.throws(() => parse({ tagId: first, tags: second }), /Invalid (feedback|review) filters/)
  }
})

test('search and tag validation report separate errors', () => {
  assert.throws(() => parseListInput({ q: 'a\0b' }), { message: 'Invalid search.' })
  assert.throws(() => parseListInput({ q: 'map', tags: ',' }), { message: 'Invalid tags.' })
})

test('review defaults and explicit workflow filters remain distinct', () => {
  const defaults = parseReviewInput({})
  assert.equal(defaults.status, 'new')
  assert.equal(defaults.followUp, false)
  for (const status of ['all', 'new', '']) {
    const parsed = parseReviewInput({ status, followUp: 'true', limit: '2' })
    assert.equal(parsed.status, status || undefined)
    assert.equal(parsed.followUp, true)
    assert.equal(parsed.limit, 2)
  }
  for (const query of [
    { followUp: '1' },
    { followUp: ['true'] },
    { status: ['new'] },
    { q: 'map' },
  ]) {
    assert.throws(() => parseReviewInput(query))
  }
})

test('discussion team filter preserves pagination and rejects unknown fields', () => {
  assert.deepEqual(parseDiscussionListInput({ type: 'team', limit: '2' }), {
    type: 'team',
    cursor: undefined,
    limit: 2,
  })
  for (const query of [
    { type: 'team', limit: '0' },
    { type: 'team', unknown: 'value' },
    { type: ['team'] },
  ]) {
    assert.throws(() => parseDiscussionListInput(query))
  }
})

test('notifications accept explicit boolean filters and strict pagination', () => {
  for (const unread of [undefined, 'true', 'false']) {
    const parsed = parseNotificationListInput(unread === undefined ? {} : { unread })
    assert.deepEqual(parsed, { unread: unread === 'true', cursor: undefined, limit: 20 })
  }
  for (const query of [
    { unread: '1' },
    { unread: '' },
    { unread: ['true'] },
    { unread: null },
    { status: 'new' },
    { limit: '0' },
    { cursor: 'bad' },
  ]) {
    assert.throws(() => parseNotificationListInput(query))
  }
})

test('query validators reject non-object inputs at the framework boundary', () => {
  for (const parse of [
    parseListInput,
    parseReviewInput,
    parseCommentListInput,
    parseDiscussionListInput,
    parseNotificationListInput,
  ]) {
    for (const query of [null, undefined, [], 'tags=ui', 1]) {
      assert.throws(() => parse(query), /Invalid .* filters/)
    }
  }
})
