import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { eq } from 'drizzle-orm'
import { eventLog } from '../../../../server/events/schema.ts'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { createFeedbackPost } from '../../tests/fixtures.ts'
import { feedbackComment, feedbackPost } from '../schema.ts'
import { createComment } from './create-comment.ts'
import { editComment } from './edit-comment.ts'
import { getComment, listComments } from './comment-queries.ts'

const databaseUrl = process.env.OPINE_TEST_DATABASE_URL
assert.ok(databaseUrl, 'Run with pnpm test:integration.')
assert.equal(process.env.DATABASE_URL, databaseUrl)

after(closeDatabase)
afterEach(async () => {
  const database = getDatabase()
  await database.delete(feedbackComment)
  await database.delete(feedbackPost)
  await database.delete(eventLog)
  await database.delete(user)
})

import { listDiscussion } from './feed.ts'
import { FeedbackWriteError } from '../common/errors.ts'
async function discussion() {
  const author = await createMember({ seed: 'contribution-types:fixture:author' })
  const member = await createMember({ seed: 'contribution-types:fixture:member' })
  const post = await createFeedbackPost({ authorId: author.user.id })
  return { author, member, post }
}
const status = (code: number) => (error: unknown) =>
  error instanceof FeedbackWriteError && error.statusCode === code

test('only other members can opine once, including concurrent attempts across types', async () => {
  const { author, member, post } = await discussion()
  await assert.rejects(
    createComment(author.user.id, post.id, { body: 'My opinion', type: 'context' }),
    status(403),
  )
  const results = await Promise.allSettled(
    ['context', 'suggestion'].map((type) =>
      createComment(member.user.id, post.id, {
        body: 'My opinion',
        type: type as 'context' | 'suggestion',
      }),
    ),
  )
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
  const failure = results.find((result) => result.status === 'rejected')!
  assert.ok(status(409)(failure.reason))
  await assert.rejects(
    getDatabase().insert(feedbackComment).values({
      postId: post.id,
      authorId: member.user.id,
      body: 'Bypass',
      type: 'different_view',
    }),
  )
  for (const actor of [author, member]) {
    await createComment(actor.user.id, post.id, { body: 'Question', type: 'discussion' })
    await createComment(actor.user.id, post.id, { body: 'Follow-up', type: 'discussion' })
  }
  assert.equal((await listDiscussion(post.id)).entries.length, 1)
  assert.equal((await listDiscussion(post.id, { type: 'discussion' })).entries.length, 4)
  const authorPage = await listDiscussion(post.id, {}, author.user.id)
  assert.equal(authorPage.participation.isPostAuthor, true)
  assert.equal(authorPage.participation.canOpine, false)
  const mine = await listDiscussion(post.id, { type: 'same_experience' }, member.user.id)
  assert.equal(mine.entries.length, 0)
  assert.ok(mine.participation.ownOpinion)
  assert.equal(mine.participation.canOpine, false)
  assert.equal(mine.participation.ownOpinion.canEdit, true)
  const visitor = await listDiscussion(post.id)
  assert.equal(visitor.participation.ownOpinion, null)
  assert.equal(visitor.participation.canOpine, false)
})

test('opinion filtering precedes pagination and creation returns the saved public opinion', async () => {
  const { post } = await discussion()
  const types = [
    'context',
    'suggestion',
    'same_experience',
    'suggestion',
    'different_view',
    'suggestion',
  ] as const
  const ids: string[] = []
  for (const [index, type] of types.entries()) {
    const member = await createMember({ seed: `opinion-filter:${index}:member` })
    const result = await createComment(member.user.id, post.id, { body: 'Experience', type })
    assert.equal(result.comment.type, type)
    assert.equal(result.comment.canEdit, true)
    assert.equal(result.comment.id, result.id)
    ids.push(result.id)
  }
  const first = await listComments(post.id, { type: 'suggestion', limit: 2 })
  assert.deepEqual(
    first.comments.map((comment) => comment.id),
    [ids[1], ids[3]],
  )
  assert.ok(first.nextCursor)
  const second = await listComments(post.id, {
    type: 'suggestion',
    limit: 2,
    cursor: JSON.parse(Buffer.from(first.nextCursor, 'base64url').toString()),
  })
  assert.deepEqual(
    second.comments.map((comment) => comment.id),
    [ids[5]],
  )
  assert.equal(second.nextCursor, null)
  assert.equal((await getComment(post.id, ids[4]!))?.type, 'different_view')
})

test('multiple opinion types interleave before pagination and empty filters retain participation', async () => {
  const { author, member, post } = await discussion()
  const own = await createComment(member.user.id, post.id, { body: 'My context', type: 'context' })
  await createComment(author.user.id, post.id, { body: 'A question', type: 'discussion' })
  const ids = [own.id]
  for (const [index, type] of (
    ['suggestion', 'same_experience', 'context', 'different_view', 'suggestion'] as const
  ).entries()) {
    const contributor = await createMember({ seed: `opinion-types:${index}:contributor` })
    ids.push((await createComment(contributor.user.id, post.id, { body: 'Perspective', type })).id)
  }
  const first = await listDiscussion(
    post.id,
    { types: ['context', 'suggestion'], limit: 2 },
    member.user.id,
  )
  assert.deepEqual(
    first.entries.map((entry) => entry.kind === 'comment' && entry.comment.id),
    ids.slice(0, 2),
  )
  assert.ok(first.nextCursor)
  const second = await listDiscussion(
    post.id,
    {
      types: ['context', 'suggestion'],
      limit: 2,
      cursor: JSON.parse(Buffer.from(first.nextCursor, 'base64url').toString()),
    },
    member.user.id,
  )
  assert.deepEqual(
    second.entries.map((entry) => entry.kind === 'comment' && entry.comment.id),
    [ids[3], ids[5]],
  )
  assert.equal(second.nextCursor, null)
  assert.equal((await listDiscussion(post.id)).entries.length, 6)
  const empty = await listDiscussion(post.id, { types: [] }, member.user.id)
  assert.deepEqual(empty.entries, [])
  assert.equal(empty.nextCursor, null)
  assert.equal(empty.participation.ownOpinion?.id, own.id)
  assert.equal(empty.participation.canOpine, false)
  const excluded = await listDiscussion(
    post.id,
    { types: ['same_experience', 'different_view'] },
    member.user.id,
  )
  assert.equal(excluded.participation.ownOpinion?.id, own.id)
  const newcomer = await createMember({
    seed: 'contribution-types:multiple-opinion-types-interleave:newcomer',
  })
  assert.equal(
    (await listDiscussion(post.id, { types: [] }, newcomer.user.id)).participation.canOpine,
    true,
  )
})

test('opinion types can change but edits cannot move between Opinions and Discussion', async () => {
  const { author, member, post } = await discussion()
  const opinion = await createComment(member.user.id, post.id, {
    body: 'A useful alternative',
    type: 'context',
  })
  await getDatabase()
    .update(feedbackComment)
    .set({ createdAt: new Date(Date.now() - 600_000) })
    .where(eq(feedbackComment.id, opinion.id))
  const edited = await editComment(member.user.id, post.id, opinion.id, {
    body: 'A useful alternative',
    type: 'suggestion',
  })
  assert.equal(edited.comment.type, 'suggestion')
  assert.ok(edited.comment.editedAt)
  assert.deepEqual(
    await editComment(member.user.id, post.id, opinion.id, { body: 'A useful alternative' }),
    edited,
  )
  await assert.rejects(
    editComment(member.user.id, post.id, opinion.id, { body: 'Move', type: 'discussion' }),
    status(400),
  )
  const comment = await createComment(author.user.id, post.id, {
    body: 'Question',
    type: 'discussion',
  })
  await assert.rejects(
    editComment(author.user.id, post.id, comment.id, { body: 'Move', type: 'context' }),
    status(400),
  )
  assert.equal(
    (await editComment(author.user.id, post.id, comment.id, { body: 'Clarified question' })).comment
      .type,
    'discussion',
  )
})

test('opinion edits wait ten minutes from publication and serialize subsequent changes', async () => {
  const { member, post } = await discussion()
  const opinion = await createComment(member.user.id, post.id, {
    body: 'Original',
    type: 'context',
  })
  const unchanged = await editComment(member.user.id, post.id, opinion.id, { body: 'Original' })
  assert.equal(unchanged.comment.editedAt, null)
  const cooldown = (error: unknown) => {
    assert.ok(error instanceof FeedbackWriteError)
    assert.equal(error.statusCode, 429)
    assert.ok(error.retryAfterSeconds! > 0 && error.retryAfterSeconds! <= 600)
    return true
  }
  await assert.rejects(
    editComment(member.user.id, post.id, opinion.id, { body: 'Too soon' }),
    cooldown,
  )
  await assert.rejects(
    editComment(member.user.id, post.id, opinion.id, { body: 'Original', type: 'suggestion' }),
    cooldown,
  )
  assert.equal((await getComment(post.id, opinion.id))?.body, 'Original')
  assert.equal(
    (await getDatabase().select().from(eventLog)).filter(
      (event) => event.eventType === 'comment.edited',
    ).length,
    0,
  )
  await getDatabase()
    .update(feedbackComment)
    .set({ createdAt: new Date(Date.now() - 600_000) })
    .where(eq(feedbackComment.id, opinion.id))
  const results = await Promise.allSettled(
    ['First', 'Second'].map((body) => editComment(member.user.id, post.id, opinion.id, { body })),
  )
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
  const rejected = results.find((result) => result.status === 'rejected')!
  cooldown(rejected.reason)
  const current = (await getComment(post.id, opinion.id))!
  await editComment(member.user.id, post.id, opinion.id, { body: current.body })
  assert.deepEqual((await getComment(post.id, opinion.id))?.editedAt, current.editedAt)
  await assert.rejects(
    editComment(member.user.id, post.id, opinion.id, { body: 'Next edit' }),
    cooldown,
  )
  await getDatabase()
    .update(feedbackComment)
    .set({ editedAt: new Date(Date.now() - 600_000) })
    .where(eq(feedbackComment.id, opinion.id))
  assert.equal(
    (await editComment(member.user.id, post.id, opinion.id, { body: 'Next edit' })).comment.body,
    'Next edit',
  )
})
