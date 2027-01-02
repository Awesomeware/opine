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
      topics: 'abilities',
      intents: 'adjust',
      limit: '2',
      cursor: encode(cursor),
    }),
    {
      q: 'map',
      topics: ['abilities'],
      intents: ['adjust'],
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
  assert.deepEqual(parseCommentListInput({ type: 'same_experience', limit: '2' }), {
    type: 'same_experience',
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

test('opinion filters accept subsets and explicit empty selection without mixing spaces', () => {
  for (const parse of [parseCommentListInput, parseDiscussionListInput]) {
    assert.deepEqual(parse({ types: 'context,suggestion', limit: '2' }), {
      types: ['context', 'suggestion'],
      cursor: undefined,
      limit: 2,
    })
    assert.deepEqual(parse({ types: '' }).types, [])
    assert.equal(parse({}).types, undefined)
    assert.deepEqual(parse({ types: ' context,context ' }).types, ['context'])
    for (const query of [
      { types: ['context', 'suggestion'] },
      { types: undefined },
      { types: null },
      { types: 'discussion' },
      { types: 'team' },
      { types: 'question' },
      { types: 'context,' },
      { types: ' ' },
      { types: 'context,context,context,context,context' },
      { types: '', type: 'discussion' },
      { types: 'suggestion', type: 'context' },
      { types: 'context', type: 'team' },
    ]) {
      assert.throws(() => parse(query), /Invalid (opinion types|discussion filters)/)
    }
  }
})

test('public and review filters use game topic slugs, intents, and literal search', () => {
  const first = 'abilities'
  const second = 'items'
  for (const parse of [parseListInput, parseReviewInput]) {
    assert.deepEqual(parse({ topics: `${first},${second},${first}` }).topics, [first, second])
    assert.deepEqual(parse({ intents: 'adjust,broken,adjust', q: ' Spell ' }).intents, [
      'adjust',
      'broken',
    ])
    assert.equal(parse({ q: ' Spell ' }).q, 'Spell')
    for (const topics of [
      '',
      null,
      undefined,
      [first],
      `${first},`,
      'Gameplay',
      '10000000-0000-4000-8000-000000000002',
      Array(101).fill(first).join(','),
    ])
      assert.throws(() => parse({ topics }), /Invalid topics/)
    for (const intents of ['', null, ['adjust'], 'invalid', 'adjust,'])
      assert.throws(() => parse({ intents }), /Invalid intents/)
    for (const query of [{ tags: 'Gameplay' }, { tagId: first }, { tagIds: first }])
      assert.throws(() => parse(query), /Invalid .* filters/)
    assert.throws(() => parse({ q: 'a\0b' }), /Invalid search/)
  }
})

test('review queues default privately and reject old public workflow filters', () => {
  assert.equal(parseReviewInput({}).queue, 'all')
  for (const queue of ['all', 'unlabelled', 'needs_action', 'resolved']) {
    assert.equal(parseReviewInput({ queue, limit: '2' }).queue, queue)
  }
  for (const query of [
    { followUp: 'true' },
    { status: 'new' },
    { queue: '' },
    { queue: ['reviewed'] },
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

test('feed accepts date filters separately from pagination and review rejects them', () => {
  assert.equal(parseListInput({ days: '7', limit: '1' }).days, 7)
  const { from, to, limit } = parseListInput({ from: '2025-03-01', to: '2025-03-02', limit: '2' })
  assert.deepEqual({ from, to, limit }, { from: '2025-03-01', to: '2025-03-02', limit: 2 })
  assert.throws(() => parseListInput({ from: '2025-03-01' }), /valid start and end dates/)
  assert.throws(() => parseReviewInput({ days: '7' }), /Invalid review filters/)
})
