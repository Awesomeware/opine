import { expect, test } from '@playwright/test'
import { eq, inArray } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { userRole } from '../../../auth/server/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import {
  feedbackTag,
  feedbackPost,
  feedbackPostTag,
  feedbackComment,
  feedbackOfficialResponse,
} from '../../server/schema.ts'
import { createTag, createFeedbackPost } from '../fixtures.ts'

test.afterAll(closeDatabase)

test('review queue pagination uses applied filters and browser history restores each queue', async ({
  page,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const administrator = await createMember({ roles: ['administrator'] })
  const tagA = await createTag({ name: 'Queue combat' })
  const tagB = await createTag({ name: 'Queue movement' })
  const database = getDatabase()
  try {
    const posts = await database
      .insert(feedbackPost)
      .values(
        Array.from({ length: 21 }, (_, index) => ({
          authorId: manager.user.id,
          title: `Combat queue item ${index + 1}`,
          description: 'Queue regression fixture',
          createdAt: new Date(Date.UTC(2020, 0, index + 1)),
        })),
      )
      .returning()
    await database
      .insert(feedbackPostTag)
      .values(posts.map((post) => ({ postId: post.id, tagId: tagA.id })))
    const other = await createFeedbackPost({
      authorId: manager.user.id,
      title: 'Movement queue item',
      createdAt: new Date('2020-02-01'),
    })
    await database.insert(feedbackPostTag).values({ postId: other.id, tagId: tagB.id })
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/review?tags=${encodeURIComponent(tagA.name)}&queue=awaiting_review`)
    const cards = page.locator('ol.feedback-list > li')
    await expect(cards).toHaveCount(20)
    await expect(cards.first()).toContainText('Combat queue item 1')
    await page.locator('summary[aria-label^="Tags:"]').click()
    await page.getByLabel(tagA.name, { exact: true }).uncheck()
    await page.getByLabel(tagB.name, { exact: true }).check()
    const moreItems = page.getByRole('button', { name: 'Load more review items', exact: true })
    await moreItems.focus()
    await moreItems.press('Enter')
    await expect(cards).toHaveCount(21)
    await expect(cards.nth(20)).toBeFocused()
    await expect(cards.last()).toContainText('Combat queue item 21')
    await expect(page.getByRole('link', { name: 'Movement queue item', exact: true })).toHaveCount(
      0,
    )
    expect(new URL(page.url()).searchParams.get('tags')).toBe(tagA.name)
    await page.getByRole('button', { name: 'Apply queue filters', exact: true }).click()
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Movement queue item')
    expect(new URL(page.url()).searchParams.getAll('tags')).toEqual([tagB.name.toLowerCase()])
    await page.goBack()
    await expect(page.getByLabel(tagA.name, { exact: true })).toBeChecked()
    await expect(page.getByLabel(tagB.name, { exact: true })).not.toBeChecked()
    await expect(cards).toHaveCount(20)
    await expect(cards.first()).toContainText('Combat queue item 1')
    await page.goForward()
    await expect(page.getByLabel(tagB.name, { exact: true })).toBeChecked()
    await expect(page.getByLabel(tagA.name, { exact: true })).not.toBeChecked()
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Movement queue item')
    await page.locator('summary[aria-label^="Tags:"]').click()
    await page.getByLabel(tagA.name, { exact: true }).check()
    await page.getByRole('button', { name: 'Apply queue filters', exact: true }).click()
    await expect(cards).toHaveCount(20)
    expect(new URL(page.url()).searchParams.getAll('tags')).toEqual([
      `${tagB.name.toLowerCase()},${tagA.name.toLowerCase()}`,
    ])
    await moreItems.click()
    await expect(cards).toHaveCount(22)
    await expect(cards.last()).toContainText('Movement queue item')
    await page.reload()
    await expect(cards).toHaveCount(20)
    await page.locator('summary[aria-label^="Tags:"]').click()
    await expect(page.getByLabel(tagA.name, { exact: true })).toBeChecked()
    await expect(page.getByLabel(tagB.name, { exact: true })).toBeChecked()
    await page.context().clearCookies()
    await page.context().addCookies([administrator.cookie])
    await page.reload()
    await expect(
      page.getByText('Sign in with a community-manager account to review feedback.', {
        exact: true,
      }),
    ).toBeVisible()
    await expect(cards).toHaveCount(0)
  } finally {
    await database.delete(feedbackPost).where(eq(feedbackPost.authorId, manager.user.id))
    await database.delete(feedbackTag).where(inArray(feedbackTag.id, [tagA.id, tagB.id]))
    await manager.cleanup()
    await administrator.cleanup()
  }
})

test('review queue reports a missing tag catalog and can retry it independently', async ({
  page,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const tag = await createTag({ name: 'Recoverable tag' })
  try {
    await page.context().addCookies([manager.cookie])
    await page.route('**/api/feedback/tags', (route) => route.fulfill({ status: 503, json: {} }))
    await page.goto('/feedback/review')
    await expect(page.getByRole('alert').filter({ hasText: 'Unable to load tags.' })).toBeVisible()
    await page.locator('summary[aria-label^="Tags:"]').click()
    await expect(page.getByText('No options available.', { exact: true })).toBeVisible()
    await page.locator('summary[aria-label^="Tags:"]').press('Escape')
    await page.unroute('**/api/feedback/tags')
    await page.getByRole('button', { name: 'Retry tags', exact: true }).click()
    await page.locator('summary[aria-label^="Tags:"]').click()
    await expect(page.getByRole('checkbox', { name: tag.name, exact: true })).toBeEnabled()
    await page.getByRole('checkbox', { name: tag.name, exact: true }).check()
  } finally {
    await getDatabase().delete(feedbackTag).where(eq(feedbackTag.id, tag.id))
    await manager.cleanup()
  }
})

test('list APIs validate query fields before authorization and accept only comma-separated tag names', async ({
  request,
}) => {
  const first = '00000000-0000-4000-8000-000000000001'
  const endpoints = [
    '/api/feedback/posts',
    '/api/feedback/review',
    '/api/feedback/notifications',
    '/api/feedback/posts/examplePost1/comments',
    '/api/feedback/posts/examplePost1/discussion',
  ]
  for (const endpoint of endpoints) {
    for (const query of ['limit=0', 'limit=1&limit=2', 'unexpected=true', 'cursor=invalid']) {
      const response = await request.get(`${endpoint}?${query}`)
      expect(response.status(), `${endpoint}?${query}`).toBe(400)
    }
  }
  for (const endpoint of ['/api/feedback/posts', '/api/feedback/review']) {
    for (const query of [
      `tagId=${first}`,
      'tags=Gameplay&tags=Combat',
      'tags=Gameplay,',
      `tags=Gameplay,${'x'.repeat(41)}`,
      'tags=',
      `tagIds=${first}`,
      'status=new',
      'followUp=true',
    ]) {
      expect((await request.get(`${endpoint}?${query}`)).status(), query).toBe(400)
    }
  }
  for (const tags of ['Gameplay', 'Gameplay,Combat']) {
    expect((await request.get(`/api/feedback/posts?tags=${tags}`)).status()).toBe(200)
    expect((await request.get(`/api/feedback/review?tags=${tags}`)).status()).toBe(401)
  }
})

test('private review never leaks through public reads or to non-manager sessions', async ({
  request,
}) => {
  const member = await createMember()
  const administrator = await createMember({ roles: ['administrator'] })
  const revokedManager = await createMember({ roles: ['community-manager'] })
  const manager = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: member.user.id })
  const base = `/api/feedback/posts/${post.publicId}`
  const headers = (cookie: string) => ({ cookie, origin: process.env.BETTER_AUTH_URL! })
  const privateFields = new Set([
    'reviewedAt',
    'reviewedBy',
    'handledThrough',
    'needsFollowUp',
    'latestCommentId',
    'workflowVersion',
    'reviewVersion',
    'status',
    'previousStatus',
    'statusResponse',
  ])
  function expectPublic(value: unknown) {
    if (!value || typeof value !== 'object') return
    for (const [key, nested] of Object.entries(value)) {
      expect(privateFields.has(key), `Private field ${key} in public response`).toBe(false)
      expectPublic(nested)
    }
  }
  try {
    expect(
      (
        await request.put(`${base}/follow`, {
          headers: headers(member.cookieHeader),
          data: { following: true },
        })
      ).status(),
    ).toBe(200)
    const commentResult = await request.post(`${base}/comments`, {
      headers: headers(member.cookieHeader),
      data: { body: 'A member example.', type: 'context' },
    })
    expect(commentResult.status()).toBe(201)
    const comment = await commentResult.json()
    const published = await request.post(`${base}/responses`, {
      headers: headers(manager.cookieHeader),
      data: { body: 'An explicit official response.', version: 1 },
    })
    expect(published.status()).toBe(201)
    const response = await published.json()
    const reviewed = await request.put(`${base}/review`, {
      headers: headers(manager.cookieHeader),
      data: { version: 2, latestCommentId: comment.id, reviewed: true },
    })
    expect(reviewed.status()).toBe(200)
    expect((await reviewed.json()).reviewedBy).toBe(manager.user.id)
    await getDatabase().delete(userRole).where(eq(userRole.userId, revokedManager.user.id))

    for (const cookie of [
      undefined,
      member.cookieHeader,
      administrator.cookieHeader,
      revokedManager.cookieHeader,
      manager.cookieHeader,
    ]) {
      const options = cookie ? { headers: headers(cookie) } : {}
      const outcomeResponse = await request.get(`${base}/outcome`, options)
      expect(outcomeResponse.status()).toBe(200)
      const outcome = await outcomeResponse.json()
      expect(Object.keys(outcome).sort()).toEqual([
        'canModerate',
        'canRespond',
        'following',
        'latestResponse',
      ])
      expect(Object.keys(outcome.latestResponse).sort()).toEqual([
        'author',
        'body',
        'createdAt',
        'id',
        'postId',
        'postPublicId',
        'publicId',
      ])
      for (const endpoint of [
        '/api/feedback/posts',
        base,
        `${base}/outcome`,
        `${base}/comments`,
        `${base}/comments/${comment.publicId}`,
        `${base}/discussion`,
        `${base}/responses/${response.publicId}`,
        ...(cookie ? ['/api/feedback/notifications'] : []),
      ]) {
        const result = await request.get(endpoint, options)
        expect(result.status(), endpoint).toBe(200)
        expectPublic(await result.json())
      }
      if (cookie === manager.cookieHeader) continue
      const denied = cookie ? 403 : 401
      for (const endpoint of [
        '/api/feedback/review',
        `${base}/review`,
        '/api/feedback/posts/doesNotExist/review',
      ]) {
        expect((await request.get(endpoint, options)).status(), endpoint).toBe(denied)
      }
      expect(
        (
          await request.put(`${base}/review`, {
            headers: cookie ? headers(cookie) : { origin: process.env.BETTER_AUTH_URL! },
            data: { version: 3, latestCommentId: comment.id, reviewed: false },
          })
        ).status(),
      ).toBe(denied)
    }
    const detail = await (await request.get(base)).json()
    expect(detail.post.latestResponsePublicId).toBe(response.publicId)
    expect(detail.post.version).toBe(1)
    const inbox = await (
      await request.get('/api/feedback/notifications', { headers: headers(member.cookieHeader) })
    ).json()
    expect(inbox.notifications).toHaveLength(1)
  } finally {
    await getDatabase().delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
    await getDatabase()
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    for (const actor of [member, administrator, revokedManager, manager]) await actor.cleanup()
  }
})

test('review handling is explicit, detects unseen comments, and leaves public feedback unchanged', async ({
  page,
  request,
}) => {
  const member = await createMember()
  const manager = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: member.user.id })
  const base = `/api/feedback/posts/${post.publicId}`
  const managerHeaders = { cookie: manager.cookieHeader, origin: process.env.BETTER_AUTH_URL! }
  async function review() {
    const result = await request.get(`${base}/review`, { headers: managerHeaders })
    expect(result.status()).toBe(200)
    return result.json()
  }
  async function queueContains(queue: string) {
    const result = await request.get(`/api/feedback/review?queue=${queue}`, {
      headers: managerHeaders,
    })
    expect(result.status()).toBe(200)
    const data = await result.json()
    return data.posts.some((item: { id: string }) => item.id === post.id)
  }
  try {
    const publicBefore = await (await request.get(base)).json()
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    const controls = page.getByRole('region', { name: 'Internal review', exact: true })
    await expect(controls.getByRole('button', { name: 'Mark reviewed', exact: true })).toBeVisible()
    expect((await review()).reviewedAt).toBeNull()
    expect(await queueContains('awaiting_review')).toBe(true)
    await controls.getByRole('button', { name: 'Mark reviewed', exact: true }).click()
    await expect(
      controls.getByRole('button', { name: 'Return to awaiting review', exact: true }),
    ).toBeVisible()
    expect(await queueContains('awaiting_review')).toBe(false)
    expect(await queueContains('reviewed')).toBe(true)
    const observed = await review()
    const comment = await request.post(`${base}/comments`, {
      headers: { cookie: member.cookieHeader, origin: process.env.BETTER_AUTH_URL! },
      data: { body: 'An additional example after review.', type: 'context' },
    })
    expect(comment.status()).toBe(201)
    expect(await queueContains('needs_follow_up')).toBe(true)
    expect(
      (
        await request.put(`${base}/review`, {
          headers: managerHeaders,
          data: {
            version: observed.version,
            latestCommentId: observed.latestCommentId,
            reviewed: true,
          },
        })
      ).status(),
    ).toBe(409)
    await page.reload()
    await controls.getByRole('button', { name: 'Mark follow-up handled', exact: true }).click()
    await expect(
      controls.getByRole('button', { name: 'Mark follow-up handled', exact: true }),
    ).toHaveCount(0)
    expect(await queueContains('needs_follow_up')).toBe(false)
    expect(await (await request.get(base)).json()).toEqual(publicBefore)
    expect((await (await request.get(`${base}/outcome`)).json()).latestResponse).toBeNull()
    await controls.getByRole('button', { name: 'Return to awaiting review', exact: true }).click()
    await expect(controls.getByRole('button', { name: 'Mark reviewed', exact: true })).toBeVisible()
    expect(await queueContains('awaiting_review')).toBe(true)
  } finally {
    await getDatabase().delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
    await getDatabase()
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await member.cleanup()
    await manager.cleanup()
  }
})
