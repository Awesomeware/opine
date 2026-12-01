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
    await page.goto(`/feedback/review?tags=${encodeURIComponent(tagA.name)}&queue=unlabelled`)
    const cards = page
      .getByRole('region', { name: 'Unlabelled feedback', exact: true })
      .getByRole('listitem')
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

test('internal review never leaks through public reads or to non-manager sessions', async ({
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
    'label',
    'commentsSinceResponse',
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
      data: { body: 'An explicit official response.' },
    })
    expect(published.status()).toBe(201)
    const response = await published.json()
    const reviewed = await request.put(`${base}/review`, {
      headers: headers(manager.cookieHeader),
      data: { label: 'resolved' },
    })
    expect(reviewed.status()).toBe(200)
    expect((await reviewed.json()).label).toBe('resolved')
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
          await request.put('/api/feedback/review', {
            headers: cookie ? headers(cookie) : { origin: process.env.BETTER_AUTH_URL! },
            data: { postIds: [post.publicId], label: 'needs_action' },
          })
        ).status(),
      ).toBe(denied)
      expect(
        (
          await request.put(`${base}/review`, {
            headers: cookie ? headers(cookie) : { origin: process.env.BETTER_AUTH_URL! },
            data: { label: null },
          })
        ).status(),
      ).toBe(denied)
    }
    const detail = await (await request.get(base)).json()
    expect(detail.post.latestResponsePublicId).toBe(response.publicId)
    expect(detail.post).not.toHaveProperty('version')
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

test('internal labels are optional, independent of responses and comments, and clearable', async ({
  page,
  request,
}) => {
  const member = await createMember()
  const manager = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: member.user.id })
  const base = `/api/feedback/posts/${post.publicId}`
  const headers = { cookie: manager.cookieHeader, origin: process.env.BETTER_AUTH_URL! }
  async function review() {
    const response = await request.get(`${base}/review`, { headers })
    expect(response.status()).toBe(200)
    return response.json()
  }
  try {
    expect(await review()).toEqual({ label: null, commentsSinceResponse: null })
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    const controls = page.getByRole('region', { name: 'Internal review', exact: true })
    const label = controls.getByRole('combobox', { name: 'Internal label', exact: true })
    await expect(label).toHaveValue('')
    await expect(controls).toContainText('No response')
    await label.selectOption('needs_action')
    await expect.poll(async () => (await review()).label).toBe('needs_action')
    await label.selectOption('resolved')
    await expect.poll(async () => (await review()).label).toBe('resolved')
    expect(
      (
        await request.post(`${base}/responses`, {
          headers,
          data: { body: 'An official response.' },
        })
      ).status(),
    ).toBe(201)
    expect(await review()).toEqual({ label: 'resolved', commentsSinceResponse: 0 })
    expect(
      (
        await request.post(`${base}/comments`, {
          headers: { cookie: member.cookieHeader, origin: process.env.BETTER_AUTH_URL! },
          data: { body: 'A new member contribution.', type: 'context' },
        })
      ).status(),
    ).toBe(201)
    expect(await review()).toEqual({ label: 'resolved', commentsSinceResponse: 1 })
    await page.reload()
    await expect(label).toHaveValue('resolved')
    await expect(controls).toContainText('1 member comment')
    await label.selectOption('')
    await expect.poll(async () => (await review()).label).toBeNull()
    expect((await review()).commentsSinceResponse).toBe(1)
    expect(
      (
        await request.post(`${base}/responses`, { headers, data: { body: 'A second response.' } })
      ).status(),
    ).toBe(201)
    expect(await review()).toEqual({ label: null, commentsSinceResponse: 0 })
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

test('managers can label selected queue rows together and filter the result', async ({
  page,
  request,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const tag = await createTag({ name: 'Bulk queue example' })
  const posts = await Promise.all(
    ['First bulk example', 'Second bulk example'].map((title) =>
      createFeedbackPost({ authorId: manager.user.id, title, tagIds: [tag.id] }),
    ),
  )
  const headers = { cookie: manager.cookieHeader, origin: process.env.BETTER_AUTH_URL! }
  try {
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/review?tags=${encodeURIComponent(tag.name)}`)
    for (const post of posts)
      await page.getByRole('checkbox', { name: `Select ${post.title}`, exact: true }).check()
    const selection = page.getByRole('group', { name: 'Selection actions', exact: true })
    await selection.getByRole('button', { name: 'Needs action', exact: true }).click()
    for (const post of posts) {
      await expect
        .poll(
          async () =>
            (
              await (
                await request.get(`/api/feedback/posts/${post.publicId}/review`, { headers })
              ).json()
            ).label,
        )
        .toBe('needs_action')
    }
    await expect(selection).toHaveCount(0)
    await expect(
      page.getByRole('checkbox', { name: 'Select all shown (up to 100)', exact: true }),
    ).toBeFocused()
    await page.getByRole('combobox', { name: 'Queue', exact: true }).selectOption('needs_action')
    await page.getByRole('combobox', { name: 'Sort', exact: true }).selectOption('most_comments')
    await page.getByRole('button', { name: 'Apply queue filters', exact: true }).click()
    const queue = page.getByRole('region', { name: 'Needs action', exact: true })
    await expect(queue.getByRole('listitem')).toHaveCount(2)
    await expect(page).toHaveURL(/sort=most_comments/)
    await page.getByRole('checkbox', { name: 'Select all shown (up to 100)', exact: true }).check()
    await selection.getByRole('button', { name: 'Clear review state', exact: true }).click()
    await expect(queue.getByRole('listitem')).toHaveCount(0)
    await expect(queue).toBeFocused()
    for (const post of posts) {
      await expect
        .poll(
          async () =>
            (
              await (
                await request.get(`/api/feedback/posts/${post.publicId}/review`, { headers })
              ).json()
            ).label,
        )
        .toBeNull()
    }
  } finally {
    await getDatabase()
      .delete(feedbackPost)
      .where(
        inArray(
          feedbackPost.id,
          posts.map((post) => post.id),
        ),
      )
    await getDatabase().delete(feedbackTag).where(eq(feedbackTag.id, tag.id))
    await manager.cleanup()
  }
})

test('a manager can retry a failed access lookup without changing accounts', async ({ page }) => {
  const manager = await createMember({ roles: ['community-manager'] })
  try {
    await page.context().addCookies([manager.cookie])
    await page.route('**/api/access', (route) => route.fulfill({ status: 503, json: {} }))
    await page.goto('/feedback/review')
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(
      page.getByText('Sign in with a community-manager account to review feedback.'),
    ).toHaveCount(0)
    await page.unroute('**/api/access')
    await page.getByRole('button', { name: /retry/i }).click()
    await expect(page.getByRole('combobox', { name: 'Queue', exact: true })).toBeVisible()
  } finally {
    await manager.cleanup()
  }
})

test('row menus support keyboard review actions and restore focus when a row leaves the queue', async ({
  page,
  request,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const tag = await createTag({ name: 'Keyboard review' })
  const post = await createFeedbackPost({
    authorId: manager.user.id,
    title: 'Keyboard review example',
    tagIds: [tag.id],
  })
  const headers = { cookie: manager.cookieHeader, origin: process.env.BETTER_AUTH_URL! }
  async function reviewLabel() {
    const response = await request.get(`/api/feedback/posts/${post.publicId}/review`, { headers })
    expect(response.status()).toBe(200)
    return (await response.json()).label
  }
  try {
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/review?tags=${encodeURIComponent(tag.name)}&queue=unlabelled`)
    const queue = page.getByRole('region', { name: 'Unlabelled feedback', exact: true })
    const actions = page.getByRole('button', { name: `Actions for ${post.title}`, exact: true })
    await actions.focus()
    await actions.press('Enter')
    const needsAction = page.getByRole('menuitem', { name: 'Mark needs action', exact: true })
    await expect(needsAction).toBeFocused()
    await needsAction.press('Enter')
    await expect(queue.getByRole('listitem')).toHaveCount(0)
    await expect(queue).toBeFocused()
    await expect.poll(reviewLabel).toBe('needs_action')

    await page.goto(`/feedback/review?tags=${encodeURIComponent(tag.name)}`)
    await actions.focus()
    await actions.press('Enter')
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('menuitem', { name: 'Mark resolved', exact: true })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect.poll(reviewLabel).toBe('resolved')
    await expect(actions).toBeFocused()
    await expect(page.getByRole('menu')).toHaveCount(0)

    await actions.press('Enter')
    await page.keyboard.press('End')
    await expect(
      page.getByRole('menuitem', { name: 'Clear review state', exact: true }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expect.poll(reviewLabel).toBeNull()
    await expect(actions).toBeFocused()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await getDatabase().delete(feedbackTag).where(eq(feedbackTag.id, tag.id))
    await manager.cleanup()
  }
})

test('bulk actions preserve selection after failure and allow clearing a mixed selection', async ({
  page,
  request,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const tag = await createTag({ name: 'Recoverable bulk review' })
  const posts = await Promise.all(
    ['First recoverable review', 'Second recoverable review'].map((title) =>
      createFeedbackPost({ authorId: manager.user.id, title, tagIds: [tag.id] }),
    ),
  )
  const headers = { cookie: manager.cookieHeader, origin: process.env.BETTER_AUTH_URL! }
  try {
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/review?tags=${encodeURIComponent(tag.name)}`)
    const selection = page.getByRole('group', { name: 'Selection actions', exact: true })
    const selectAll = page.getByRole('checkbox', {
      name: 'Select all shown (up to 100)',
      exact: true,
    })
    await expect(selection).toHaveCount(0)
    const first = page.getByRole('checkbox', { name: `Select ${posts[0]!.title}`, exact: true })
    await first.check()
    await expect(selectAll).toBeChecked({ indeterminate: true })
    await expect(selection).toContainText('1 selected')
    await selection.getByRole('button', { name: 'Clear selection', exact: true }).click()
    await expect(selection).toHaveCount(0)
    await expect(first).not.toBeChecked()
    await expect(selectAll).not.toBeChecked()
    await expect(selectAll).toBeFocused()

    await selectAll.check()
    await expect(selection).toContainText('2 selected')
    let writeAttempts = 0
    await page.route('**/api/feedback/review', async (route) => {
      if (route.request().method() !== 'PUT') return route.continue()
      writeAttempts += 1
      await route.fulfill({ status: 503, json: {} })
    })
    await selection.getByRole('button', { name: 'Resolve', exact: true }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(selection).toContainText('2 selected')
    await expect(selectAll).toBeChecked()
    await expect(selection.getByRole('button', { name: 'Resolve', exact: true })).toBeEnabled()
    for (const post of posts) {
      const response = await request.get(`/api/feedback/posts/${post.publicId}/review`, {
        headers,
      })
      expect((await response.json()).label).toBeNull()
    }
    expect(writeAttempts).toBe(1)

    await page.unroute('**/api/feedback/review')
    await selection.getByRole('button', { name: 'Resolve', exact: true }).click()
    await expect(selection).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(selectAll).toBeFocused()
    for (const post of posts) {
      const response = await request.get(`/api/feedback/posts/${post.publicId}/review`, {
        headers,
      })
      expect((await response.json()).label).toBe('resolved')
    }
  } finally {
    await getDatabase()
      .delete(feedbackPost)
      .where(
        inArray(
          feedbackPost.id,
          posts.map((post) => post.id),
        ),
      )
    await getDatabase().delete(feedbackTag).where(eq(feedbackTag.id, tag.id))
    await manager.cleanup()
  }
})
