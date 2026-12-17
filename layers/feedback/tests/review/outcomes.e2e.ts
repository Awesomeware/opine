import { Client } from 'pg'
import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import {
  feedbackComment,
  feedbackOfficialResponse,
  feedbackNotification,
  feedbackPost,
} from '../../server/schema.ts'
import { classification, createFeedbackPost } from '../fixtures.ts'

test.afterAll(closeDatabase)
const headers = (cookie: string) => ({
  origin: process.env.BETTER_AUTH_URL!,
  cookie,
})

test('a typed contribution receives an official outcome and followers can read its notification', async ({
  page,
  request,
}, testInfo) => {
  const author = await createMember({ name: 'Proposal author' })
  const follower = await createMember({ name: 'Interested player' })
  const cm = await createMember({ name: 'Community representative', roles: ['community-manager'] })
  let postId: string | undefined
  try {
    const created = await request.post('/api/feedback/posts', {
      headers: headers(author.cookieHeader),
      data: {
        classification: classification(),
        title: 'Make group invitations clearer',
        description: 'The invitation is too easy to miss.',
      },
    })
    expect(created.status()).toBe(201)
    const createdPost = await created.json()
    postId = createdPost.id
    const postPublicId = createdPost.publicId
    const base = `/api/feedback/posts/${postPublicId}`
    await page.context().addCookies([follower.cookie])
    await page.goto(`/feedback/${postPublicId}`)
    const outcome = page.getByRole('region', { name: 'Feedback overview' })
    await expect(outcome).toContainText('No official response yet.')
    await page.getByRole('button', { name: 'Follow updates', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unfollow updates', exact: true })).toBeVisible()
    await page.getByRole('radio', { name: 'Suggestion', exact: true }).check()
    await page
      .getByLabel('Your opinion', { exact: true })
      .fill('Could invitations remain visible for longer?')
    await page.getByRole('button', { name: 'Submit opinion', exact: true }).click()
    await page.waitForURL(/comment=/)
    const commentId = new URL(page.url()).searchParams.get('comment')!
    expect(
      (
        await (
          await request.get('/api/feedback/notifications', {
            headers: { cookie: follower.cookieHeader },
          })
        ).json()
      ).unreadCount,
    ).toBe(0)
    const ordinary = await request.post(`${base}/comments`, {
      headers: headers(cm.cookieHeader),
      data: { body: 'I have also noticed this when playing.', type: 'context' },
    })
    expect(ordinary.status()).toBe(201)
    expect((await (await request.get(`${base}/outcome`)).json()).latestResponse).toBeNull()

    await page.context().clearCookies()
    await page.context().addCookies([cm.cookie])
    await page.goto('/feedback/review')
    await expect(page.getByRole('heading', { name: 'Review queue', exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Make group invitations clearer', exact: true }).click()
    await expect(page.getByLabel('Official response', { exact: true })).toBeHidden()
    await page.getByText('Publish an official response', { exact: true }).click()
    const composer = page.getByRole('form', { name: 'Publish official response' })
    await composer
      .getByLabel('Official response', { exact: true })
      .fill('We acknowledge the issue and are evaluating invitation visibility.')
    await composer.getByRole('button', { name: 'Publish official response', exact: true }).click()
    await expect(page.locator('article.official-response')).toContainText(
      'We acknowledge the issue',
    )
    const first = (await (await request.get(`${base}/outcome`)).json()).latestResponse
    await page.getByRole('button', { name: 'Opinions', exact: true }).click()
    await page.getByRole('checkbox', { name: 'Context', exact: true }).uncheck()
    await expect(page.locator('article.official-response')).toContainText(first.body)
    await expect(page.locator(`#comment-${commentId}`)).toBeVisible()
    await page.evaluate(() => Reflect.set(window, 'opineResponseNavigationMarker', 'same-document'))
    await page.getByRole('link', { name: 'Response link', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`response=${first.publicId}`))
    expect(new URL(page.url()).hash).toBe('')
    await expect(page.locator(`#response-${first.publicId}`)).toBeInViewport()
    expect(await page.evaluate(() => Reflect.get(window, 'opineResponseNavigationMarker'))).toBe(
      'same-document',
    )
    await expect(page.getByRole('button', { name: 'Official responses', exact: true })).toHaveCount(
      0,
    )
    await expect(
      page.getByRole('heading', { name: 'Official responses', exact: true }),
    ).toBeVisible()
    await expect(page.locator('article.official-response')).toContainText(first.body)
    await expect(page.locator(`#response-${first.publicId}`)).toBeVisible()
    await expect(page.locator(`#comment-${commentId}`)).toBeVisible()
    const contrasts = await page
      .locator('article.official-response')
      .first()
      .evaluate((card) => {
        const luminance = (color: string) => {
          const rgb = color
            .match(/\d+(?:\.\d+)?/g)!
            .slice(0, 3)
            .map(Number)
            .map((value) => {
              const channel = value / 255
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
            })
          return rgb[0]! * 0.2126 + rgb[1]! * 0.7152 + rgb[2]! * 0.0722
        }
        const background = luminance(getComputedStyle(card).backgroundColor)
        return Array.from(card.querySelectorAll('p, a')).map((element) => {
          const foreground = luminance(getComputedStyle(element).color)
          return (
            (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
          )
        })
      })
    for (const contrast of contrasts) expect(contrast).toBeGreaterThanOrEqual(4.5)
    await page.setViewportSize({ width: 375, height: 812 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    await page.screenshot({
      path: testInfo.outputPath('official-outcome-mobile.png'),
      fullPage: true,
    })
    await page.setViewportSize({ width: 1280, height: 900 })
    const proposalHeading = await page
      .getByRole('heading', { name: 'Make group invitations clearer', exact: true })
      .boundingBox()
    const sidebar = await page
      .getByRole('complementary', { name: 'Official updates and following' })
      .boundingBox()
    const featured = await page.locator('article.official-response').boundingBox()
    const discussionHeading = await page
      .getByRole('heading', { name: 'Community feedback', exact: true })
      .boundingBox()
    expect(proposalHeading).not.toBeNull()
    expect(sidebar).not.toBeNull()
    expect(featured).not.toBeNull()
    expect(discussionHeading).not.toBeNull()
    expect(sidebar!.x).toBeGreaterThan(proposalHeading!.x)
    expect(featured!.y).toBeGreaterThan(proposalHeading!.y)
    expect(discussionHeading!.y).toBeGreaterThan(featured!.y)
    await page.screenshot({
      path: testInfo.outputPath('official-outcome-desktop.png'),
      fullPage: true,
    })

    await page.context().clearCookies()
    await page.context().addCookies([follower.cookie])
    await page.goto('/feedback/notifications')
    await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible()
    await page.getByRole('link', { name: /Make group invitations clearer/ }).click()
    await expect(page).toHaveURL(new RegExp(`response=${first.publicId}`))
    await expect(page.locator(`#response-${first.publicId}`)).toContainText(first.body)
    await page.goto('/feedback/notifications')
    await page.getByRole('button', { name: 'Mark as read', exact: true }).click()
    await expect(page.getByText('No unread notifications.', { exact: true })).toBeVisible()
    expect(
      (
        await (
          await request.get('/api/feedback/notifications', {
            headers: { cookie: follower.cookieHeader },
          })
        ).json()
      ).unreadCount,
    ).toBe(0)
    await page.goto(`/feedback/${postPublicId}`)
    await page.getByRole('button', { name: 'Unfollow updates', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Follow updates', exact: true })).toBeVisible()

    const secondResult = await request.post(`${base}/responses`, {
      headers: headers(cm.cookieHeader),
      data: { body: 'We are collecting examples from longer play sessions.' },
    })
    expect(secondResult.status()).toBe(201)
    await secondResult.json()
    await page.reload()
    await expect(
      page.locator('article.official-response').filter({ hasText: 'We are collecting examples' }),
    ).toBeVisible()
    const authorInbox = await (
      await request.get('/api/feedback/notifications', { headers: { cookie: author.cookieHeader } })
    ).json()
    expect(authorInbox.unreadCount).toBe(2)
    const followerInbox = await (
      await request.get('/api/feedback/notifications', {
        headers: { cookie: follower.cookieHeader },
      })
    ).json()
    expect(followerInbox.notifications).toHaveLength(1)
    expect(followerInbox.notifications[0].readAt).toBeTruthy()
    await page.goto('/feedback')
    const postRow = page
      .locator('article.post-row')
      .filter({ hasText: 'Make group invitations clearer' })
    await expect(
      postRow.getByRole('link', { name: 'Official response', exact: true }),
    ).toHaveAttribute(
      'href',
      `/feedback/${postPublicId}?response=${(await (await request.get(`${base}/outcome`)).json()).latestResponse.publicId}`,
    )
  } finally {
    if (postId) {
      await getDatabase().delete(feedbackComment).where(eq(feedbackComment.postId, postId))
      await getDatabase()
        .delete(feedbackOfficialResponse)
        .where(eq(feedbackOfficialResponse.postId, postId))
      await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, postId))
    }
    for (const member of [author, follower, cm]) await member.cleanup()
  }
})

test('official writes and private queues enforce roles, origin, ownership, and validation', async ({
  request,
}) => {
  const member = await createMember()
  const cm = await createMember({ roles: ['community-manager'] })
  const admin = await createMember({ roles: ['administrator'] })
  const post = await createFeedbackPost({ authorId: member.user.id })
  const base = `/api/feedback/posts/${post.publicId}`
  try {
    for (const cookie of [member.cookieHeader, admin.cookieHeader]) {
      expect((await request.get('/api/feedback/review', { headers: { cookie } })).status()).toBe(
        403,
      )
      expect(
        (
          await request.post(`${base}/responses`, {
            headers: headers(cookie),
            data: { body: 'Not official' },
          })
        ).status(),
      ).toBe(403)
    }
    for (const url of ['/api/feedback/review', '/api/feedback/notifications'])
      expect((await request.get(url)).status()).toBe(401)
    const writes = [
      { method: 'POST', url: `${base}/responses`, data: { body: 'A response' } },
      { method: 'PUT', url: `${base}/follow`, data: { following: true } },
      {
        method: 'PUT',
        url: `${base}/review`,
        data: { label: 'resolved' },
      },
    ]
    for (const write of writes) {
      expect(
        (
          await request.fetch(write.url, {
            ...write,
            headers: { origin: process.env.BETTER_AUTH_URL! },
          })
        ).status(),
      ).toBe(401)
      expect(
        (
          await request.fetch(write.url, {
            ...write,
            headers: { ...headers(cm.cookieHeader), origin: 'https://invalid.example' },
          })
        ).status(),
      ).toBe(403)
    }
    for (const data of [
      { body: '' },
      { body: 'Invalid', status: 'closed' },
      { body: 'Forged', authorId: member.user.id },
      { body: 'Valid response', version: 1 },
    ])
      expect(
        (
          await request.post(`${base}/responses`, { headers: headers(cm.cookieHeader), data })
        ).status(),
      ).toBe(400)
    expect(
      (
        await request.put(`${base}/follow`, {
          headers: headers(member.cookieHeader),
          data: { following: true },
        })
      ).status(),
    ).toBe(200)
    const result = await request.post(`${base}/responses`, {
      headers: headers(cm.cookieHeader),
      data: { body: 'An official answer' },
    })
    expect(result.status()).toBe(201)
    const responseId = (await result.json()).publicId
    const inbox = await (
      await request.get('/api/feedback/notifications', { headers: { cookie: member.cookieHeader } })
    ).json()
    expect(inbox.notifications).toHaveLength(1)
    const notification = `/api/feedback/notifications/${inbox.notifications[0].id}`
    expect(
      (
        await request.patch(notification, {
          headers: headers(admin.cookieHeader),
          data: { read: true },
        })
      ).status(),
    ).toBe(404)
    expect(
      (
        await request.patch(notification, {
          headers: { ...headers(member.cookieHeader), origin: 'https://invalid.example' },
          data: { read: true },
        })
      ).status(),
    ).toBe(403)
    expect(
      (
        await request.get('/api/feedback/notifications', {
          headers: { cookie: admin.cookieHeader },
        })
      ).status(),
    ).toBe(200)
    expect(
      (
        await (
          await request.get('/api/feedback/notifications', {
            headers: { cookie: admin.cookieHeader },
          })
        ).json()
      ).notifications,
    ).toHaveLength(0)
    const publicResponse = await (await request.get(`${base}/responses/${responseId}`)).json()
    expect(publicResponse.response.body).toBe('An official answer')
    expect(JSON.stringify(publicResponse)).not.toContain(member.user.email)
    expect(
      (
        await request.patch(`${base}/comments/${responseId}`, {
          headers: headers(cm.cookieHeader),
          data: { body: 'Mutated official record' },
        })
      ).status(),
    ).toBe(404)
  } finally {
    await getDatabase()
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    for (const actor of [member, cm, admin]) await actor.cleanup()
  }
})

test('official response uncertainty never retries and other managers may publish independently', async ({
  page,
  request,
}) => {
  const cm = await createMember({ roles: ['community-manager'] })
  const otherCm = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: cm.user.id })
  const base = `/api/feedback/posts/${post.publicId}`
  try {
    await page.context().addCookies([cm.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.getByLabel('Official response', { exact: true })).toBeHidden()
    await page.getByText('Publish an official response', { exact: true }).click()
    const composer = page.getByRole('form', { name: 'Publish official response' })
    await composer
      .getByLabel('Official response', { exact: true })
      .fill('We plan to improve the invitation signal.')
    await page.route(`**${base}/responses`, async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      const result = await route.fetch()
      expect(result.status()).toBe(201)
      await route.abort('failed')
    })
    await composer.getByRole('button', { name: 'Publish official response', exact: true }).click()
    await expect(
      composer.getByRole('button', { name: 'Publish official response', exact: true }),
    ).toBeEnabled()
    await expect(page.getByRole('region', { name: 'Feedback overview' })).toContainText(
      'Check the current content before submitting again.',
    )
    await page.unroute(`**${base}/responses`)
    await page.reload()
    await expect(page.locator('article.official-response')).toContainText(
      'We plan to improve the invitation signal.',
    )
    await page.getByText('Publish an official response', { exact: true }).click()
    await expect(composer.getByLabel('Official response', { exact: true })).toHaveValue('')
    expect(
      await getDatabase()
        .select()
        .from(feedbackOfficialResponse)
        .where(eq(feedbackOfficialResponse.postId, post.id)),
    ).toHaveLength(1)
    await composer
      .getByLabel('Official response', { exact: true })
      .fill('Additional details after reviewing the newer outcome.')
    const concurrent = await request.post(`${base}/responses`, {
      headers: headers(otherCm.cookieHeader),
      data: { body: 'The invitation change is now available.' },
    })
    expect(concurrent.status()).toBe(201)
    await composer.getByRole('button', { name: 'Publish official response', exact: true }).click()
    await expect(composer.getByLabel('Official response', { exact: true })).toHaveValue('')
    const final = await (await request.get(`${base}/outcome`)).json()
    expect(final.latestResponse.body).toBe('Additional details after reviewing the newer outcome.')
    expect(
      await getDatabase()
        .select()
        .from(feedbackOfficialResponse)
        .where(eq(feedbackOfficialResponse.postId, post.id)),
    ).toHaveLength(3)
  } finally {
    await getDatabase()
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await cm.cleanup()
    await otherCm.cleanup()
  }
})

test('an authorized publication can finish after revocation but its retry must authorize again', async ({
  request,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: manager.user.id })
  const blocker = new Client({ connectionString: process.env.OPINE_TEST_DATABASE_URL })
  const observer = new Client({ connectionString: process.env.OPINE_TEST_DATABASE_URL })
  await blocker.connect()
  await observer.connect()
  let pending: ReturnType<typeof request.post> | undefined
  try {
    await blocker.query('begin')
    const { rows } = await blocker.query('select pg_backend_pid() as pid')
    await blocker.query('select id from auth_user where id = $1 for no key update', [
      manager.user.id,
    ])
    const options = {
      headers: headers(manager.cookieHeader),
      data: { body: 'Authorized before access was revoked.' },
    }
    const endpoint = `/api/feedback/posts/${post.publicId}/responses`
    pending = request.post(endpoint, options)
    // The writer has passed the HTTP boundary and is waiting to serialize its mutation.
    await expect
      .poll(async () => {
        const waiting = await observer.query(
          'select 1 from pg_stat_activity where $1::integer = any(pg_blocking_pids(pid))',
          [rows[0].pid],
        )
        return waiting.rowCount
      })
      .toBeGreaterThan(0)
    await observer.query('delete from auth_user_role where user_id = $1 and role = $2', [
      manager.user.id,
      'community-manager',
    ])
    await blocker.query('commit')
    expect((await pending).status()).toBe(201)
    expect((await request.post(endpoint, options)).status()).toBe(403)
  } finally {
    await blocker.query('rollback')
    await pending?.catch(() => {})
    await blocker.end()
    await observer.end()
    await getDatabase()
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await manager.cleanup()
  }
})

test('community managers pause contributions, reopen them, and archive feedback for everyone', async ({
  page,
  request,
}) => {
  const author = await createMember()
  const manager = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: author.user.id })
  const base = `/api/feedback/posts/${post.publicId}`

  try {
    await page.context().addCookies([author.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.getByRole('button', { name: 'Edit feedback', exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Moderation', exact: true })).toHaveCount(0)
    expect(
      (
        await request.put(`${base}/lock`, {
          headers: headers(author.cookieHeader),
          data: { locked: true },
        })
      ).status(),
    ).toBe(403)
    expect(
      (
        await request.post(`${base}/archive`, {
          headers: headers(author.cookieHeader),
          data: {},
        })
      ).status(),
    ).toBe(403)

    await page.context().clearCookies()
    await page.context().addCookies([manager.cookie])
    await page.reload()
    await page.getByRole('button', { name: 'Lock feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unlock feedback', exact: true })).toBeVisible()
    await expect(
      page.getByText('Locked · Contributions and changes are paused.', { exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /^Agree/ })).toBeDisabled()
    await expect(page.getByLabel('Add a comment', { exact: true })).toHaveCount(0)
    await expect(page.getByText('Publish an official response', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Follow updates', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unfollow updates', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Unlock feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Lock feedback', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Discussion', exact: true }).click()
    await expect(page.getByLabel('Add a comment', { exact: true })).toBeVisible()
    await expect(page.getByText('Publish an official response', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Archive feedback', exact: true }).click()
    await expect(
      page.getByText('There is no restore option in the app.', { exact: false }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Confirm archive', exact: true }).click()
    await expect(page).toHaveURL('/feedback')
    await expect(page.getByRole('link', { name: post.title, exact: true })).toHaveCount(0)
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.getByRole('heading', { name: 'Feedback not found' })).toBeVisible()
    await page.context().clearCookies()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Feedback not found' })).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await author.cleanup()
    await manager.cleanup()
  }
})

test('unlocking restores author editing without requiring another post read', async ({ page }) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: manager.user.id })

  try {
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.getByRole('button', { name: 'Edit feedback', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Lock feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unlock feedback', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Edit feedback', exact: true })).toHaveCount(0)

    // Confirmed mutation data must remain usable without a successful follow-up read.
    await page.route(`**/api/feedback/posts/${post.publicId}`, (route) =>
      route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
    )
    await page.getByRole('button', { name: 'Unlock feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Edit feedback', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await manager.cleanup()
  }
})

test('loading the final notification page focuses its first new result', async ({ page }) => {
  const member = await createMember()
  const post = await createFeedbackPost({ authorId: member.user.id })
  const database = getDatabase()
  try {
    const responses = await database
      .insert(feedbackOfficialResponse)
      .values(
        Array.from({ length: 21 }, (_, index) => ({
          postId: post.id,
          authorId: member.user.id,
          body: `Official update ${index + 1}`,
          createdAt: new Date(Date.UTC(2026, 0, 1, 12, index)),
        })),
      )
      .returning()
    await database.insert(feedbackNotification).values(
      responses.map((response) => ({
        userId: member.user.id,
        responseId: response.id,
        createdAt: response.createdAt,
      })),
    )
    await page.context().addCookies([member.cookie])
    await page.goto('/feedback/notifications')
    const items = page.locator('ol.feedback-list > li')
    await expect(items).toHaveCount(20)
    const more = page.getByRole('button', { name: 'Load more notifications' })
    await more.focus()
    await more.press('Enter')
    await expect(items).toHaveCount(21)
    await expect(items.nth(20)).toBeFocused()
    await expect(more).toHaveCount(0)
  } finally {
    await database
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await database.delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await member.cleanup()
  }
})

test('following applies confirmed writes while failed reads and uncertain writes remain distinct', async ({
  page,
}) => {
  const member = await createMember()
  const post = await createFeedbackPost({ authorId: member.user.id })
  const base = `/api/feedback/posts/${post.publicId}`
  try {
    await page.context().addCookies([member.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.getByRole('button', { name: 'Follow updates', exact: true })).toBeEnabled()
    await page.route(`**${base}/outcome`, (route) => route.fulfill({ status: 503, json: {} }))
    await page.getByRole('button', { name: 'Follow updates', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unfollow updates', exact: true })).toBeEnabled()
    await page.getByRole('button', { name: 'Unfollow updates', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Follow updates', exact: true })).toBeEnabled()
    await page.route(`**${base}/follow`, async (route) => {
      await route.fetch()
      await route.abort('failed')
    })
    await page.getByRole('button', { name: 'Follow updates', exact: true }).click()
    await expect(page.getByRole('button', { name: /^(Unfollow|Follow) updates$/ })).toBeDisabled()
    await expect(
      page.getByRole('button', { name: 'Reload follow state', exact: true }),
    ).toBeEnabled()
    await page.unroute(`**${base}/outcome`)
    await page.getByRole('button', { name: 'Reload follow state', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unfollow updates', exact: true })).toBeEnabled()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await member.cleanup()
  }
})

test('official history paginates independently and response links resolve beyond the first page', async ({
  page,
}) => {
  const author = await createMember()
  const cm = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: author.user.id })
  try {
    const responses = await getDatabase()
      .insert(feedbackOfficialResponse)
      .values(
        Array.from({ length: 22 }, (_, index) => ({
          postId: post.id,
          authorId: cm.user.id,
          body: `Team update ${index}`,
          createdAt: new Date(Date.UTC(2026, 0, 1, 10, index)),
        })),
      )
      .returning()
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.locator('article.official-response')).toHaveCount(20)
    await page.getByRole('button', { name: 'Discussion', exact: true }).click()
    await expect(page.locator('article.official-response')).toHaveCount(20)
    await page.getByRole('button', { name: 'Load more responses', exact: true }).press('Enter')
    await expect(page.locator('article.official-response')).toHaveCount(22)
    await expect(page.locator('article.official-response').nth(20)).toBeFocused()
    const linked = responses[21]!
    await page.goto(
      `/feedback/${post.publicId}?contribution=discussion&response=${linked.publicId}`,
    )
    await expect(page.locator(`#response-${linked.publicId}`)).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Discussion', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.getByRole('button', { name: 'Load more responses', exact: true }).click()
    await expect(page.locator('article.official-response')).toHaveCount(22)
    await expect(page.locator(`#response-${linked.publicId}`)).toHaveCount(1)
  } finally {
    await getDatabase()
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await cm.cleanup()
    await author.cleanup()
  }
})

test('a confirmed official publication remains visible when history and permalink reads fail', async ({
  page,
}) => {
  const author = await createMember()
  const cm = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: author.user.id })
  try {
    await page.context().addCookies([cm.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.getByText('No official responses yet.', { exact: true })).toBeVisible()
    await page.route(`**/api/feedback/posts/${post.publicId}/discussion?**`, (route) => {
      if (new URL(route.request().url()).searchParams.get('type') === 'team') {
        return route.fulfill({ status: 503, json: {} })
      }
      return route.continue()
    })
    await page.route(`**/api/feedback/posts/${post.publicId}/responses/*`, (route) =>
      route.fulfill({ status: 503, json: {} }),
    )
    await page.getByText('Publish an official response', { exact: true }).click()
    await page.getByLabel('Official response', { exact: true }).fill('Confirmed team update')
    await page.getByRole('button', { name: 'Publish official response', exact: true }).click()
    await expect(page.locator('article.official-response')).toContainText('Confirmed team update')
    await expect(
      page.getByRole('button', { name: 'Retry official responses', exact: true }),
    ).toBeVisible()
  } finally {
    await getDatabase()
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await cm.cleanup()
    await author.cleanup()
  }
})
