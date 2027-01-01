import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { userRole } from '../../../auth/server/schema.ts'
import { feedbackComment, feedbackPost } from '../../server/schema.ts'
import { createFeedbackPost } from '../fixtures.ts'

test.afterAll(closeDatabase)

test('deleted inspection is CM-only, opt-in, uncached and revoked on the next request', async ({
  request,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const admin = await createMember({ seed: `${test.info().title}:admin`, roles: ['administrator'] })
  const cm = await createMember({ seed: `${test.info().title}:cm`, roles: ['community-manager'] })
  const db = getDatabase()
  const post = await createFeedbackPost({
    authorId: member.user.id,
    title: 'Private deleted fixture',
    archivedAt: new Date(),
  })
  await db.insert(feedbackComment).values({
    postId: post.id,
    authorId: member.user.id,
    body: 'Retained deleted opinion',
    type: 'context',
    archivedAt: new Date(),
  })
  const list = '/api/feedback/moderation/content'
  const detail = `${list}/${post.publicId}`
  try {
    for (const endpoint of [list, detail]) {
      expect((await request.get(`${endpoint}?showDeleted=true`)).status()).toBe(401)
      for (const caller of [member, admin]) {
        expect(
          (
            await request.get(`${endpoint}?showDeleted=true`, {
              headers: { cookie: caller.cookieHeader },
            })
          ).status(),
        ).toBe(403)
      }
    }
    const headers = { cookie: cm.cookieHeader }
    const ordinary = await request.get(list, { headers })
    expect((await ordinary.json()).posts.map((row: { id: string }) => row.id)).not.toContain(
      post.id,
    )
    expect((await request.get(detail, { headers })).status()).toBe(404)
    const inspected = await request.get(`${detail}?showDeleted=true`, { headers })
    expect(inspected.status()).toBe(200)
    expect(inspected.headers()['cache-control']).toContain('no-store')
    const data = await inspected.json()
    expect(data.post.title).toBe('Private deleted fixture')
    expect(data.entries[0].body).toBe('Retained deleted opinion')
    expect(data.entries[0].archivedAt).toBeTruthy()
    expect(data.entries[0].canEdit).toBeUndefined()
    expect((await request.get(`/api/feedback/posts/${post.publicId}`, { headers })).status()).toBe(
      404,
    )
    expect((await request.get(`${detail}?showDeleted=truthy`, { headers })).status()).toBe(400)
    await db.delete(userRole).where(eq(userRole.userId, cm.user.id))
    for (const endpoint of [list, detail]) {
      expect((await request.get(`${endpoint}?showDeleted=true`, { headers })).status()).toBe(403)
    }
  } finally {
    await db.delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
    await db.delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await Promise.all([member.cleanup(), admin.cleanup(), cm.cleanup()])
  }
})
