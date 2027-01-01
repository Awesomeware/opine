import { expect, test, type APIResponse } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { eventLog } from '../../../server/events/schema.ts'
import { classification } from './fixtures.ts'
import { feedbackPost } from '../server/schema.ts'
import { closeDatabase, getDatabase } from '../../../server/db/index.ts'
import { createMember } from '../../auth/tests/fixtures.ts'
import { savePersistenceFixture, type PersistenceFixture } from './persistence-fixture.ts'

test.afterAll(closeDatabase)

test('prepare explicit persistence state before database and application restart', async ({
  request,
}) => {
  const content: PersistenceFixture['content'] = {
    title: 'Persistent feedback proposal',
    description: 'Keep combat indicators visible.',
    comment: 'A concrete example of the problem.',
    editedComment: 'A clearer example of the problem.',
    firstResponse: 'We acknowledge the issue.',
    latestResponse: 'We are collecting examples.',
    topicName: 'Classes, builds, spells and abilities',
    authorName: 'Persistence author',
    classification: classification({
      topicId: 'abilities',
      intent: 'broken',
      details: { names: ['Persistent unknown spell'], classes: 'Druid' },
    }),
  }
  const author = await createMember({
    seed: `${test.info().title}:author`,
    name: content.authorName,
  })
  const follower = await createMember({
    seed: `${test.info().title}:follower`,
    name: 'Persistence follower',
  })
  const manager = await createMember({
    seed: `${test.info().title}:manager`,
    roles: ['administrator', 'community-manager'],
  })

  const headers = (cookie = author.cookieHeader) => ({
    origin: process.env.BETTER_AUTH_URL!,
    cookie,
  })

  async function result(response: APIResponse, status = 200) {
    expect(response.status()).toBe(status)
    return response.json()
  }

  // This is the only scenario that deliberately survives the main test phase.
  // Every persisted mutation goes through HTTP so notifications and saved content are real.
  const post = await result(
    await request.post('/api/feedback/posts', {
      headers: headers(),
      data: {
        title: 'Initial proposal',
        description: content.description,
        classification: content.classification,
      },
    }),
    201,
  )

  const base = `/api/feedback/posts/${post.publicId}`
  await result(
    await request.patch(base, {
      headers: headers(),
      data: {
        title: content.title,
        description: content.description,
        classification: content.classification,
      },
    }),
  )

  const comment = await result(
    await request.post(`${base}/comments`, {
      headers: headers(author.cookieHeader),
      data: { body: content.comment, type: 'discussion' },
    }),
    201,
  )
  await result(
    await request.patch(`${base}/comments/${comment.publicId}`, {
      headers: headers(),
      data: { body: content.editedComment, type: 'discussion' },
    }),
  )
  await result(
    await request.put(`${base}/reactions`, { headers: headers(), data: { kind: 'agree' } }),
  )
  await result(
    await request.put(`${base}/follow`, {
      headers: headers(follower.cookieHeader),
      data: { following: true },
    }),
  )

  const first = await result(
    await request.post(`${base}/responses`, {
      headers: headers(manager.cookieHeader),
      data: { body: content.firstResponse },
    }),
    201,
  )

  const inbox = await result(
    await request.get('/api/feedback/notifications', { headers: headers(follower.cookieHeader) }),
  )
  expect(inbox.notifications).toHaveLength(1)
  const notificationId = inbox.notifications[0].id
  await result(
    await request.patch(`/api/feedback/notifications/${notificationId}`, {
      headers: headers(follower.cookieHeader),
      data: { read: true },
    }),
  )
  await result(
    await request.put(`${base}/follow`, {
      headers: headers(follower.cookieHeader),
      data: { following: false },
    }),
  )

  const second = await result(
    await request.post(`${base}/responses`, {
      headers: headers(manager.cookieHeader),
      data: { body: content.latestResponse },
    }),
    201,
  )

  await result(
    await request.put(`${base}/review`, {
      headers: headers(manager.cookieHeader),
      data: { label: 'resolved' },
    }),
  )

  const lockedPost = await result(
    await request.post('/api/feedback/posts', {
      headers: headers(follower.cookieHeader),
      data: {
        classification: classification(),
        title: 'Persistent locked feedback',
        description: content.description,
      },
    }),
    201,
  )
  const locked = await result(
    await request.put(`/api/feedback/posts/${lockedPost.publicId}/lock`, {
      headers: headers(manager.cookieHeader),
      data: { locked: true },
    }),
  )
  const archivedPost = await result(
    await request.post('/api/feedback/posts', {
      headers: headers(manager.cookieHeader),
      data: {
        classification: classification(),
        title: 'Persistent archived feedback',
        description: content.description,
      },
    }),
    201,
  )
  await result(
    await request.post(`/api/feedback/posts/${archivedPost.publicId}/archive`, {
      headers: headers(manager.cookieHeader),
      data: {},
    }),
  )
  const [archived] = await getDatabase()
    .select({ archivedAt: feedbackPost.archivedAt })
    .from(feedbackPost)
    .where(eq(feedbackPost.id, archivedPost.id))
  expect(archived?.archivedAt).toBeTruthy()
  const moderationEvents = await getDatabase()
    .select({ id: eventLog.id, eventType: eventLog.eventType, details: eventLog.details })
    .from(eventLog)
    .where(eq(eventLog.actorId, manager.user.id))
  const savedEvents = moderationEvents.filter(
    (event) => event.eventType === 'post.locked' || event.eventType === 'post.archived',
  )
  expect(savedEvents).toHaveLength(2)

  // Expected state follows the operations above: one edited Discussion comment,
  // one agreement, two responses for the author, and one read notification for
  // the follower who unfollowed before the second response. Carry this through
  // restart rather than reconstructing expectations from post-restart reads.
  await savePersistenceFixture({
    content,
    expected: {
      agreeCount: 1,
      comments: [{ body: content.editedComment, type: 'discussion' }],
      review: { label: 'resolved', commentsSinceResponse: 0 },
      authorUnreadCount: 2,
      followerInbox: { unreadCount: 0, notificationCount: 1 },
    },
    postPublicId: post.publicId,
    lockedPostPublicId: lockedPost.publicId,
    archivedPostPublicId: archivedPost.publicId,
    commentId: comment.id,
    commentPublicId: comment.publicId,
    firstResponsePublicId: first.publicId,
    postId: post.id,
    lockedPostId: lockedPost.id,
    lockedAt: locked.lockedAt,
    archivedPostId: archivedPost.id,
    archivedAt: archived!.archivedAt!.toISOString(),
    moderationEvents: savedEvents,
    userIds: [author.user.id, follower.user.id, manager.user.id],
    authorCookie: author.cookie,
    followerCookie: follower.cookie,
    managerCookie: manager.cookie,
    firstResponseId: first.id,
    latestResponseId: second.id,
    notificationId,
  })
})
