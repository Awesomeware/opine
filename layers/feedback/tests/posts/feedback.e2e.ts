import { getTopic } from '../../shared/games/index.ts'
import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import {
  feedbackComment,
  feedbackFollow,
  feedbackOfficialResponse,
  feedbackPost,
} from '../../server/schema.ts'
import { classification, createFeedbackPost } from '../fixtures.ts'

test.afterAll(closeDatabase)

test('a member publishes feedback and shares a public link', async ({
  page,
  browser,
}, testInfo) => {
  const member = await createMember({ seed: `${test.info().title}:member`, name: 'Aster' })
  try {
    await page.context().addCookies([member.cookie])
    await page.goto('/feedback/new')
    await page.getByRole('button', { name: 'Game experience', exact: true }).click()
    await page.getByRole('radio', { name: 'General game feedback', exact: true }).check()
    await page.getByRole('radio', { name: 'Share an experience', exact: true }).check()
    await page
      .getByLabel('Title', { exact: true })
      .fill('Getting a group together takes most of my evening')
    await page.getByRole('button', { name: 'Submit feedback', exact: true }).click()
    await expect(page.getByRole('main').getByRole('alert')).toBeFocused()
    await expect(page.getByLabel('Feedback', { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
      'Getting a group together takes most of my evening',
    )
    await page
      .getByLabel('Feedback', { exact: true })
      .fill(
        'We spent forty minutes travelling and replacing someone who left.\nI only had ninety minutes to play. <script>window.injected = true</script>',
      )
    await expect(page.getByText('Suggested improvement', { exact: false })).toHaveCount(0)
    await expect(page.getByText('Related topics (optional)', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Submit feedback', exact: true }).click()
    await page.waitForURL(/\/feedback\/[A-Za-z0-9_-]{12}$/)
    await expect(
      page.getByRole('heading', { name: 'Getting a group together takes most of my evening' }),
    ).toBeVisible()
    const path = new URL(page.url()).pathname
    const publicId = path.split('/').at(-1)!
    const [post] = await getDatabase()
      .select()
      .from(feedbackPost)
      .where(eq(feedbackPost.publicId, publicId))
    expect(post).toBeDefined()
    const postId = post!.id
    const [follow] = await getDatabase()
      .select()
      .from(feedbackFollow)
      .where(eq(feedbackFollow.postId, postId))
    expect(follow?.userId).toBe(member.user.id)
    expect(await page.evaluate(() => Object.hasOwn(window, 'injected'))).toBe(false)
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.getByRole('button', { name: 'Copy link' }).click()
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'Link copied.' }),
    ).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url())
    await page.screenshot({
      path: testInfo.outputPath('feedback-detail-desktop.png'),
      fullPage: true,
    })
    const visitor = await browser.newContext({ viewport: { width: 375, height: 812 } })
    try {
      const publicPage = await visitor.newPage()
      await publicPage.goto(page.url())
      await expect(
        publicPage.getByRole('heading', {
          name: 'Getting a group together takes most of my evening',
        }),
      ).toBeVisible()
      await expect(
        publicPage.getByRole('button', { name: 'Sign in with Discord', exact: true }),
      ).toBeVisible()
      await expect(publicPage.getByText('Aster', { exact: true })).toBeVisible()
      expect(
        await publicPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true)
      await publicPage.screenshot({
        path: testInfo.outputPath('feedback-detail-mobile.png'),
        fullPage: true,
      })
    } finally {
      await visitor.close()
    }
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('public browsing combines filters, loads more, and handles empty and missing feedback', async ({
  page,
}, testInfo) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const topic = getTopic('interface')!
  try {
    for (let index = 0; index < 43; index++) {
      await createFeedbackPost({
        authorId: member.user.id,
        classification: classification({ topicId: topic.id }),
        title: `Combat clarity ${index}`,
      })
    }
    await createFeedbackPost({ authorId: member.user.id, title: 'Feedback about another topic' })
    await page.goto(`/feedback?topics=${encodeURIComponent(topic.id)}`)
    await expect(page.getByRole('checkbox', { name: topic.name, exact: true })).toBeChecked()
    await expect(page.locator('article.post-row')).toHaveCount(20)
    const more = page.getByRole('button', { name: 'Load more feedback' })
    await more.focus()
    await more.press('Enter')
    await expect(page.locator('article.post-row')).toHaveCount(40)
    await expect(page.locator('ol.feedback-list > li').nth(20)).toBeFocused()
    await expect(more).toBeVisible()
    await more.focus()
    await more.press('Enter')
    await expect(page.locator('article.post-row')).toHaveCount(43)
    await expect(page.locator('ol.feedback-list > li').nth(40)).toBeFocused()
    await expect(more).toHaveCount(0)
    await page.getByLabel('Search feedback').fill('Combat clarity 22')
    await page.getByRole('button', { name: 'Apply filters' }).click()
    await expect(page.locator('article.post-row')).toHaveCount(1)
    await expect(page.getByRole('link', { name: 'Combat clarity 22', exact: true })).toBeVisible()
    await page.screenshot({
      path: testInfo.outputPath('feedback-list-desktop.png'),
      fullPage: true,
    })
    await page.setViewportSize({ width: 375, height: 812 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    await page.getByRole('button', { name: /^Filters/ }).click()
    await page.getByLabel('Search feedback').fill('no matching experience')
    await page.getByRole('button', { name: 'Apply filters' }).click()
    await expect(page.getByRole('heading', { name: 'No feedback found' })).toBeVisible()
    await page.goto('/feedback/missingPost1')
    await expect(page.getByRole('heading', { name: 'Feedback not found' })).toBeVisible()
    await page.goto('/feedback/new')
    await expect(page.getByRole('button', { name: 'Sign in with Discord to post' })).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('submission enforces identity, origin, validation, and rate limits', async ({ request }) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const origin = process.env.BETTER_AUTH_URL!
  const data = {
    classification: classification(),
    title: 'Clearer combat feedback',
    description: 'Hits need more readable feedback.',
  }
  const headers = { origin, cookie: member.cookieHeader }
  try {
    expect(
      (await request.post('/api/feedback/posts', { headers: { origin }, data })).status(),
    ).toBe(401)
    expect(
      (
        await request.post('/api/feedback/posts', {
          headers: { ...headers, origin: 'https://attacker.invalid' },
          data,
        })
      ).status(),
    ).toBe(403)
    for (const invalid of [
      { ...data, authorId: 'someone-else' },
      { ...data, status: 'planned' },
      { ...data, title: ' ' },
      { ...data, description: 'x'.repeat(10001) },
    ]) {
      expect((await request.post('/api/feedback/posts', { headers, data: invalid })).status()).toBe(
        400,
      )
    }
    expect((await request.get('/api/feedback/posts?limit=10000')).status()).toBe(400)
    expect((await request.get('/api/feedback/posts?cursor=not-valid')).status()).toBe(400)
    const attempts = await Promise.all(
      [0, 1].map(() => request.post('/api/feedback/posts', { headers, data })),
    )
    expect(attempts.map((response) => response.status()).sort()).toEqual([201, 429])
    const limited = await request.post('/api/feedback/posts', {
      headers,
      data,
    })
    expect(limited.status()).toBe(429)
    expect(Number(limited.headers()['retry-after'])).toBeGreaterThan(0)
    const records = await getDatabase()
      .select()
      .from(feedbackPost)
      .where(eq(feedbackPost.authorId, member.user.id))
    expect(records).toHaveLength(1)
    expect(records.every((post) => !('status' in post))).toBe(true)
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('unsaved forms clear on reload or navigation without storing browser drafts', async ({
  page,
}) => {
  const member = await createMember({
    seed: `${test.info().title}:member`,
    roles: ['community-manager'],
  })
  const database = getDatabase()
  const post = await createFeedbackPost({ authorId: member.user.id })
  const topic = getTopic('interface')!
  const [comment] = await database
    .insert(feedbackComment)
    .values({
      postId: post.id,
      authorId: member.user.id,
      body: 'Published comment',
      type: 'discussion',
    })
    .returning()
  const assertNoStoredForms = async () => {
    expect(
      await page.evaluate(() =>
        [...Object.keys(sessionStorage), ...Object.keys(localStorage)].filter((key) =>
          key.startsWith('opine.feedback.'),
        ),
      ),
    ).toEqual([])
  }

  try {
    await page.context().addCookies([member.cookie])
    await page.goto('/feedback/new')
    const title = page.getByLabel('Title', { exact: true })
    const body = page.getByLabel('Feedback', { exact: true })
    const selectedTopic = page.getByRole('radio', {
      name: topic!.name,
      exact: true,
      includeHidden: true,
    })
    for (const leave of ['reload', 'navigate'] as const) {
      await title.fill('Unsubmitted title')
      await body.fill('Unsubmitted feedback')
      await page.getByRole('button', { name: 'Game experience', exact: true }).click()
      await selectedTopic.check()
      await assertNoStoredForms()
      if (leave === 'reload') {
        await page.reload()
      } else {
        await page.getByRole('link', { name: '← All feedback' }).click()
        await expect(page).toHaveURL(/\/feedback$/)
        await page.goBack()
      }
      await expect(title).toHaveValue('')
      await expect(body).toHaveValue('')
      await expect(selectedTopic).not.toBeChecked()
    }

    await page.goto(`/feedback/${post.publicId}?contribution=discussion`)
    const contribution = page.getByLabel('Add a comment', { exact: true })
    await contribution.fill('An unsent question')
    await page.getByText('Publish an official response', { exact: true }).click()
    await page.getByLabel('Official response', { exact: true }).fill('An unpublished answer')
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    await page.getByLabel('Title', { exact: true }).fill('An unsaved title edit')
    const card = page.locator(`#comment-${comment!.publicId}`)
    await card.getByRole('button', { name: 'Edit comment', exact: true }).click()
    await card.getByLabel('Edit comment', { exact: true }).fill('An unsaved comment edit')
    await assertNoStoredForms()
    await page.reload()
    await expect(contribution).toHaveValue('')
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
    await page.getByText('Publish an official response', { exact: true }).click()
    await expect(page.getByLabel('Official response', { exact: true })).toHaveValue('')
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    await expect(page.getByLabel('Title', { exact: true })).toHaveValue(post.title)
    await card.getByRole('button', { name: 'Edit comment', exact: true }).click()
    await expect(card.getByLabel('Edit comment', { exact: true })).toHaveValue(comment!.body)
    await assertNoStoredForms()
  } finally {
    await database.delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
    await database.delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await member.cleanup()
  }
})

test('public topic filters match either topic and survive history, reload and clearing', async ({
  page,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const prefix = 'Topic-filter fixture'
  const title = (value: string) => `${prefix} ${value}`
  const expectSearchPreserved = () => expect(new URL(page.url()).searchParams.get('q')).toBe(prefix)
  const first = getTopic('abilities')!
  const second = getTopic('items')!
  try {
    await createFeedbackPost({
      authorId: member.user.id,
      title: title('First topic only'),
      classification: classification({ topicId: first.id }),
    })
    await createFeedbackPost({
      authorId: member.user.id,
      title: title('Second topic only'),
      classification: classification({ topicId: second.id }),
    })
    await createFeedbackPost({
      authorId: member.user.id,
      title: title('Another first-topic post'),
      classification: classification({ topicId: first.id }),
    })
    await createFeedbackPost({ authorId: member.user.id, title: title('Neither selected topic') })
    await page.goto(`/feedback?${new URLSearchParams({ topics: first.id, q: prefix })}`)
    const rows = page.locator('article.post-row')
    expectSearchPreserved()
    await expect(rows).toHaveCount(2)
    const firstOption = page.getByLabel(first.name, { exact: true })
    const secondOption = page.getByLabel(second.name, { exact: true })
    await secondOption.focus()
    await secondOption.press('Space')
    expectSearchPreserved()
    await expect(rows).toHaveCount(2)
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
    expectSearchPreserved()
    await expect(rows).toHaveCount(3)
    await expect(
      page.getByRole('link', { name: title('Another first-topic post'), exact: true }),
    ).toHaveCount(1)
    expect(new URL(page.url()).searchParams.getAll('topics')).toEqual([`${first.id},${second.id}`])
    await page.goBack()
    expectSearchPreserved()
    await expect(rows).toHaveCount(2)
    await expect(firstOption).toBeChecked()
    await expect(secondOption).not.toBeChecked()
    await page.goForward()
    expectSearchPreserved()
    await expect(rows).toHaveCount(3)
    await expect(secondOption).toBeChecked()
    await page.reload()
    expectSearchPreserved()
    await expect(rows).toHaveCount(3)
    await expect(firstOption).toBeChecked()
    await expect(secondOption).toBeChecked()
    await page.getByRole('button', { name: 'Clear topics', exact: true }).click()
    await expect(firstOption).not.toBeChecked()
    await expect(secondOption).not.toBeChecked()
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
    await expect(
      page.getByRole('link', { name: title('Neither selected topic'), exact: true }),
    ).toBeVisible()
    expectSearchPreserved()
    await expect(rows).toHaveCount(4)
    expect(new URL(page.url()).searchParams.has('topics')).toBe(false)
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('public resource links reject internal UUIDs', async ({ page, request }) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const database = getDatabase()
  const post = await createFeedbackPost({ authorId: member.user.id })
  try {
    const [comment] = await database
      .insert(feedbackComment)
      .values({
        postId: post.id,
        authorId: member.user.id,
        body: 'A linked contribution.',
        type: 'discussion',
      })
      .returning()
    const [response] = await database
      .insert(feedbackOfficialResponse)
      .values({
        postId: post.id,
        authorId: member.user.id,
        body: 'A linked official response.',
      })
      .returning()
    const base = `/api/feedback/posts/${post.publicId}`
    for (const path of [
      base,
      `${base}/comments/${comment!.publicId}`,
      `${base}/responses/${response!.publicId}`,
    ]) {
      expect((await request.get(path)).status()).toBe(200)
    }
    for (const path of [
      `/api/feedback/posts/${post.id}`,
      `/api/feedback/posts/${post.id}/comments/${comment!.publicId}`,
      `${base}/comments/${comment!.id}`,
      `${base}/responses/${response!.id}`,
    ]) {
      expect((await request.get(path)).status()).toBe(404)
    }
    await page.goto(`/feedback/${post.publicId}?comment=${comment!.publicId}`)
    await expect(page.locator(`#comment-${comment!.publicId}`)).toContainText(comment!.body)
    await expect(page.locator(`#comment-${comment!.id}`)).toHaveCount(0)
    await page.goto(`/feedback/${post.publicId}?response=${response!.publicId}`)
    await expect(page.locator(`#response-${response!.publicId}`)).toContainText(response!.body)
    await expect(page.locator(`#response-${response!.id}`)).toHaveCount(0)
    await page.goto(`/feedback/${post.id}`)
    await expect(page.getByRole('heading', { name: 'Feedback not found' })).toBeVisible()
  } finally {
    await database.delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
    await database
      .delete(feedbackOfficialResponse)
      .where(eq(feedbackOfficialResponse.postId, post.id))
    await database.delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await member.cleanup()
  }
})

test('feed uses a desktop sidebar and preserves filters through the mobile disclosure', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/feedback')
  const filters = page.getByRole('search', { name: 'Filter feedback' })
  const results = page.getByRole('region', { name: 'Feedback results' })
  await expect(filters).toBeVisible()
  const sidebarBox = await filters.boundingBox()
  const resultsBox = await results.boundingBox()
  expect(resultsBox!.x).toBeGreaterThan(sidebarBox!.x + sidebarBox!.width)
  await page.screenshot({ path: testInfo.outputPath('feed-desktop.png'), fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  const toggle = page.getByRole('button', { name: /^Filters/ })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(filters).not.toBeVisible()
  await toggle.focus()
  await toggle.press('Enter')
  await expect(filters).toBeVisible()
  const search = page.getByLabel('Search feedback')
  await search.fill('remember this draft')
  await toggle.click()
  await expect(filters).not.toBeVisible()
  await toggle.press('Space')
  await expect(search).toHaveValue('remember this draft')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.screenshot({ path: testInfo.outputPath('feed-mobile-filters.png'), fullPage: true })

  await page.setViewportSize({ width: 900, height: 1000 })
  await expect(filters).toBeVisible()
  expect((await results.boundingBox())!.y).toBeGreaterThan((await filters.boundingBox())!.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(900)
})

test('feed heading and filters follow list scrolling across desktop and narrow layouts', async ({
  page,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  try {
    for (let index = 0; index < 25; index++) {
      await createFeedbackPost({ authorId: member.user.id, title: `Sticky browsing ${index}` })
    }
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 900, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport)
      await page.goto('/feedback?q=Sticky%20browsing')
      await expect(page.locator('article.post-row')).toHaveCount(20)
      if (viewport.width < 650) await page.getByRole('button', { name: /^Filters/ }).click()
      if (viewport.width >= 1100) {
        await page.evaluate(() => window.scrollTo(0, 1000))
      } else {
        await page.locator('.page-heading').evaluate((element) => element.scrollIntoView())
        const results = page.getByRole('region', { name: 'Feedback results' })
        const before = await results.boundingBox()
        await results.hover()
        await page.mouse.wheel(0, 1000)
        await expect.poll(() => results.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
        expect((await results.boundingBox())!.y).toBe(before!.y)
        const panel = await page
          .getByRole('complementary', { name: 'Feedback filters' })
          .boundingBox()
        expect(before!.y).toBeGreaterThan(panel!.y + panel!.height)
        expect(before!.y + before!.height).toBeLessThanOrEqual(viewport.height)
        await results.focus()
        await page.keyboard.press('End')
        await expect(page.getByRole('button', { name: 'Load more feedback' })).toBeInViewport()
      }
      const heading = page.getByRole('heading', { name: 'Community feedback', exact: true })
      const panel = page.getByRole('complementary', { name: 'Feedback filters' })
      await expect(heading).toBeInViewport()
      await expect(page.getByLabel('Search feedback')).toBeInViewport()
      const headingBox = await heading.boundingBox()
      const panelBox = await panel.boundingBox()
      expect(headingBox!.y).toBeGreaterThanOrEqual(0)
      expect(headingBox!.y).toBeLessThan(30)
      expect(panelBox!.y).toBeGreaterThan(headingBox!.y + headingBox!.height)
      expect(panelBox!.y + panelBox!.height).toBeLessThanOrEqual(viewport.height)
      const apply = page.getByRole('button', { name: 'Apply filters', exact: true })
      await apply.focus()
      await expect(apply).toBeInViewport()
      await expect(apply).toBeFocused()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
    }
    await page.setViewportSize({ width: 1440, height: 500 })
    const apply = page.getByRole('button', { name: 'Apply filters', exact: true })
    await apply.focus()
    await expect(apply).toBeInViewport()
    await expect(
      page.getByRole('heading', { name: 'Community feedback', exact: true }),
    ).toBeInViewport()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})
