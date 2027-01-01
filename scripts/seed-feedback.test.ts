import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseFeedbackSeed, validateSeedTarget } from './seed-feedback.ts'

function post() {
  return {
    id: 'post-0001',
    authorName: 'Maple Fox',
    createdAt: '2026-12-25T10:20:30.123Z',
    title: '  Better maps  ',
    description: '  Please improve maps.\n\nKeep this paragraph.  ',
    classification: {
      gameId: 'eqlegends',
      topicId: 'interface',
      intent: 'suggest',
      details: { feature: 'Map' },
    },
    classificationReview: { needsReview: false, flags: [] },
    reviewFlags: [],
  }
}

test('reviewed feedback parsing preserves complete text, classification and creation time', () => {
  const source = post()
  const input = { complete: true, posts: [source] }
  const parsed = parseFeedbackSeed(input)
  assert.equal(parsed[0]!.title, source.title)
  assert.equal(parsed[0]!.description, source.description)
  assert.deepEqual(parsed[0]!.classification, source.classification)
  assert.equal(parsed[0]!.createdAt.toISOString(), source.createdAt)
})

test('feedback parsing gives repeatable identities and shares one author across posts', () => {
  const source = post()
  const input = { complete: true, posts: [source, { ...source, id: 'post-0002' }] }
  const parsed = parseFeedbackSeed(input)

  assert.equal(parsed[0]!.authorId, parsed[1]!.authorId)
  assert.notEqual(parsed[0]!.id, parsed[1]!.id)
  assert.deepEqual(parseFeedbackSeed(input), parsed)
})

test('feedback parsing requires a complete nonempty export', () => {
  for (const input of [
    null,
    {},
    { complete: false, posts: [post()] },
    { complete: true, posts: [] },
  ]) {
    assert.throws(() => parseFeedbackSeed(input), /complete, nonempty reviewed feedback export/)
  }
})

test('feedback parsing rejects duplicate post identities', () => {
  assert.throws(() => parseFeedbackSeed({ complete: true, posts: [post(), post()] }), /duplicate/)
})

test('feedback parsing rejects invalid or unreviewed posts', () => {
  for (const override of [
    { id: 'unknown' },
    { authorName: '' },
    { createdAt: 'not a date' },
    { title: '' },
    { description: '' },
    { classification: null },
    { classification: { ...post().classification, topicId: 'unknown' } },
    { classificationReview: { needsReview: true, flags: [] } },
    { classificationReview: { needsReview: false, flags: ['needs-context'] } },
    { classificationReview: undefined },
    { reviewFlags: ['empty-body'] },
  ]) {
    const input = { complete: true, posts: [{ ...post(), ...override }] }
    assert.throws(() => parseFeedbackSeed(input), /Invalid, duplicate, or unreviewed seed post/)
  }
})

test('feedback seed target accepts loopback PostgreSQL and refuses remote, URL options and production', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    assert.equal(
      validateSeedTarget({ DATABASE_URL: `postgresql://test:test@${host}:5432/opine` }).hostname,
      host,
    )
  }
  for (const DATABASE_URL of [
    'postgresql://test:test@db.example/opine',
    'postgresql://test:test@localhost/opine?host=db.example',
    'postgresql://test:test@localhost/opine#fragment',
    'https://localhost/opine',
    'postgresql://localhost/',
    '',
  ])
    assert.throws(() => validateSeedTarget({ DATABASE_URL }))
  assert.throws(() =>
    validateSeedTarget({ DATABASE_URL: 'postgresql://localhost/opine', NODE_ENV: 'production' }),
  )
})
