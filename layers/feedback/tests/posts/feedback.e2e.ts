import { getTopic, topics } from '../../shared/games/index.ts'
import { feedbackIntents } from '../../shared/posts/classification.ts'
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
    await expect(page.getByRole('combobox', { name: 'Topic', exact: true })).toHaveValue('')
    await expect(
      page.getByRole('button', { name: `Remove topic: ${topic.name}`, exact: true }),
    ).toBeVisible()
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
    await page.getByLabel('Search feedback').fill('no matching experience')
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

test('search and additive dropdowns automatically create removable chips', async ({ page }) => {
  const first = getTopic('abilities')!
  const second = getTopic('items')!
  const experience = feedbackIntents.find((item) => item.value === 'experience')!
  const broken = feedbackIntents.find((item) => item.value === 'broken')!
  const query = 'Applied chip search'
  await page.goto('/feedback')
  const search = page.getByRole('searchbox', { name: 'Search feedback' })
  const topicSelect = page.getByRole('combobox', { name: 'Topic', exact: true })
  const typeSelect = page.getByRole('combobox', { name: 'Feedback type', exact: true })
  await expect(page.getByRole('button', { name: 'Apply filters', exact: true })).toHaveCount(0)
  await search.fill(query)
  await expect(
    page.getByRole('button', { name: `Remove search: ${query}`, exact: true }),
  ).toBeVisible()
  for (const topic of [first, second]) {
    await topicSelect.selectOption(topic.id)
    await expect(
      page.getByRole('button', { name: `Remove topic: ${topic.name}`, exact: true }),
    ).toBeVisible()
    await expect(topicSelect).toHaveValue('')
    await expect(topicSelect.getByRole('option', { name: topic.name, exact: true })).toHaveCount(0)
  }
  for (const type of [experience, broken]) {
    await typeSelect.selectOption(type.value)
    await expect(
      page.getByRole('button', { name: `Remove feedback type: ${type.label}`, exact: true }),
    ).toBeVisible()
    await expect(typeSelect).toHaveValue('')
    await expect(typeSelect.getByRole('option', { name: type.label, exact: true })).toHaveCount(0)
  }
  const topicChip = page.getByRole('button', { name: `Remove topic: ${first.name}`, exact: true })
  await topicChip.focus()
  await topicChip.press('Enter')
  await expect(topicChip).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Clear filters', exact: true })).toBeFocused()
  await expect(topicSelect.getByRole('option', { name: first.name, exact: true })).toHaveCount(1)
  expect(new URL(page.url()).searchParams.get('q')).toBe(query)
  expect(new URL(page.url()).searchParams.get('topics')).toBe(second.id)
  expect(new URL(page.url()).searchParams.get('intents')).toBe(
    `${experience.value},${broken.value}`,
  )
  await page
    .getByRole('button', { name: `Remove feedback type: ${experience.label}`, exact: true })
    .click()
  await expect(typeSelect.getByRole('option', { name: experience.label, exact: true })).toHaveCount(
    1,
  )
  await expect.poll(() => new URL(page.url()).searchParams.get('intents')).toBe(broken.value)
  await search.fill('Immediate search')
  await search.press('Enter')
  await expect(
    page.getByRole('button', { name: 'Remove search: Immediate search', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Remove search: Immediate search', exact: true }).click()
  await expect(search).toHaveValue('')
  await expect.poll(() => new URL(page.url()).searchParams.has('q')).toBe(false)
})

test('post chips add filters by keyboard while preserving the current search and dates', async ({
  page,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const topic = topics[0]!
  const intent = feedbackIntents[0]!
  const title = 'Clickable post chip fixture'
  const dates = { from: '2025-03-10', to: '2025-03-12' }
  try {
    await createFeedbackPost({
      authorId: member.user.id,
      title,
      classification: classification({ topicId: topic.id, intent: intent.value }),
      createdAt: new Date('2025-03-11T12:00:00Z'),
    })
    await page.goto(`/feedback?${new URLSearchParams({ q: title, ...dates })}`)
    const row = page.locator('article.post-row').filter({ hasText: title })
    const topicLink = row.getByRole('link', {
      name: `Filter by topic: ${topic.name}`,
      exact: true,
    })
    await topicLink.focus()
    await topicLink.press('Enter')
    await expect(
      page.getByRole('button', { name: `Remove topic: ${topic.name}`, exact: true }),
    ).toBeVisible()
    const intentLink = row.getByRole('link', {
      name: `Filter by feedback type: ${intent.label}`,
      exact: true,
    })
    await intentLink.focus()
    await intentLink.press('Enter')
    await expect(
      page.getByRole('button', { name: `Remove feedback type: ${intent.label}`, exact: true }),
    ).toBeVisible()
    const expectedFilters = { q: title, ...dates, topics: topic.id, intents: intent.value }
    await expect
      .poll(() => Object.fromEntries(new URL(page.url()).searchParams))
      .toEqual(expectedFilters)
    const requests: string[] = []
    page.on('request', (request) => {
      if (
        request.isNavigationRequest() ||
        new URL(request.url()).pathname === '/api/feedback/posts'
      ) {
        requests.push(request.url())
      }
    })
    const documentHandle = await page.evaluateHandle(() => document)
    for (const link of [topicLink, intentLink]) {
      const target = new URL((await link.getAttribute('href'))!, page.url())
      expect(Object.fromEntries(target.searchParams)).toEqual(expectedFilters)
      await link.click()
      await link.focus()
      await link.press('Enter')
    }
    // Let navigation/network tasks run before asserting this really was a no-op.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    expect(await documentHandle.evaluate((original) => original === document)).toBe(true)
    expect(requests).toEqual([])
    await documentHandle.dispose()
    await expect
      .poll(() => Object.fromEntries(new URL(page.url()).searchParams))
      .toEqual(expectedFilters)
    await expect(row).toBeVisible()
    await expect(
      page.getByRole('button', { name: `Remove topic: ${topic.name}`, exact: true }),
    ).toHaveCount(1)
    await expect(
      page.getByRole('button', { name: `Remove feedback type: ${intent.label}`, exact: true }),
    ).toHaveCount(1)

    // Already-selected chips must also preserve noncanonical shared URLs.
    await page.goto(
      `/feedback?${new URLSearchParams({
        ...expectedFilters,
        topics: `${topic.id},${topic.id}`,
        intents: `${intent.value},${intent.value}`,
      })}`,
    )
    await expect(row).toBeVisible()
    const originalUrl = page.url()
    const repeatedDocument = await page.evaluateHandle(() => document)
    requests.length = 0
    for (const link of [topicLink, intentLink]) {
      await link.click()
      await link.press('Enter')
    }
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    expect(page.url()).toBe(originalUrl)
    expect(await repeatedDocument.evaluate((original) => original === document)).toBe(true)
    expect(requests).toEqual([])
    await repeatedDocument.dispose()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('filter navigation keeps the document and existing rows while updating', async ({ page }) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const topic = topics[0]!
  const title = 'Retained feedback while filtering'
  const initial = Promise.withResolvers<void>()
  const update = Promise.withResolvers<void>()
  try {
    await createFeedbackPost({
      authorId: member.user.id,
      title,
      classification: classification({ topicId: topic.id }),
    })
    await page.route('**/api/feedback/posts?**', async (route) => {
      const response = await route.fetch()
      const filtered = new URL(route.request().url()).searchParams.has('topics')
      await (filtered ? update.promise : initial.promise)
      await route.fulfill({ response })
    })
    await page.goto(`/feedback?q=${encodeURIComponent(title)}`)
    await expect(
      page.getByRole('region', { name: 'Feedback results' }).getByRole('status'),
    ).toHaveText('Loading feedback…')
    initial.resolve()
    const row = page.locator('article.post-row').filter({ hasText: title })
    await expect(row).toBeVisible()
    const originalRow = await row.elementHandle()
    const originalDocument = await page.evaluateHandle(() => document)
    await row.getByRole('link', { name: `Filter by topic: ${topic.name}`, exact: true }).click()
    await expect(
      page.getByRole('button', { name: `Remove topic: ${topic.name}`, exact: true }),
    ).toBeVisible()
    const results = page.getByRole('region', { name: 'Feedback results' })
    await expect(results).toHaveAttribute('aria-busy', 'true')
    await expect(results.getByRole('status')).toHaveText('Updating results…')
    await expect(row).toBeVisible()
    expect(await originalDocument.evaluate((original) => original === document)).toBe(true)
    expect(await originalRow!.evaluate((original) => original.isConnected)).toBe(true)
    update.resolve()
    await expect(results).toHaveAttribute('aria-busy', 'false')
    expect(await originalRow!.evaluate((original) => original.isConnected)).toBe(true)
    await page.goBack()
    await expect(
      page.getByRole('button', { name: `Remove topic: ${topic.name}`, exact: true }),
    ).toHaveCount(0)
    await expect(row).toBeVisible()
    expect(await originalDocument.evaluate((original) => original === document)).toBe(true)
  } finally {
    initial.resolve()
    update.resolve()
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('failed filter updates keep previous results and retry the selected filters', async ({
  page,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const intent = feedbackIntents[0]!
  const title = 'Retained feedback after failed filtering'
  try {
    await createFeedbackPost({
      authorId: member.user.id,
      title,
      classification: classification({ intent: intent.value }),
    })
    await page.goto(`/feedback?q=${encodeURIComponent(title)}`)
    const row = page.locator('article.post-row').filter({ hasText: title })
    await expect(row).toBeVisible()
    const originalDocument = await page.evaluateHandle(() => document)
    const originalRow = await row.elementHandle()
    await page.route('**/api/feedback/posts?**', (route) =>
      route.fulfill({ status: 503, json: {} }),
    )
    await row
      .getByRole('link', { name: `Filter by feedback type: ${intent.label}`, exact: true })
      .click()
    await expect(page.getByRole('alert')).toContainText(
      'Unable to update feedback. Previous results are still shown; the selected filters have not loaded.',
    )
    await expect(
      page.getByRole('button', { name: `Remove feedback type: ${intent.label}`, exact: true }),
    ).toBeVisible()
    await expect(row).toBeVisible()
    expect(await originalDocument.evaluate((original) => original === document)).toBe(true)
    expect(await originalRow!.evaluate((original) => original.isConnected)).toBe(true)
    await page.unroute('**/api/feedback/posts?**')
    const retried = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return (
        url.pathname === '/api/feedback/posts' && url.searchParams.get('intents') === intent.value
      )
    })
    await page.getByRole('button', { name: 'Retry', exact: true }).click()
    await retried
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(row).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('new filters discard delayed search and pagination results', async ({ page }) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const oldQuery = 'Old pagination fixture'
  const slowQuery = 'Slow search fixture'
  const latestQuery = 'Latest search fixture'
  const pagination = Promise.withResolvers<void>()
  const paginationStarted = Promise.withResolvers<void>()
  const paginationFinished = Promise.withResolvers<void>()
  const slow = Promise.withResolvers<void>()
  const slowStarted = Promise.withResolvers<void>()
  const slowFinished = Promise.withResolvers<void>()
  try {
    for (let index = 0; index < 21; index++) {
      await createFeedbackPost({ authorId: member.user.id, title: `${oldQuery} ${index}` })
    }
    for (const title of [slowQuery, latestQuery]) {
      await createFeedbackPost({ authorId: member.user.id, title })
    }
    await page.goto(`/feedback?q=${encodeURIComponent(oldQuery)}`)
    await expect(page.locator('article.post-row')).toHaveCount(20)
    await page.route('**/api/feedback/posts?**', async (route) => {
      const query = new URL(route.request().url()).searchParams
      const response = await route.fetch()
      if (query.has('cursor')) {
        paginationStarted.resolve()
        await pagination.promise
        await route.fulfill({ response })
        paginationFinished.resolve()
      } else if (query.get('q') === slowQuery) {
        slowStarted.resolve()
        await slow.promise
        await route.fulfill({ response })
        slowFinished.resolve()
      } else {
        await route.fulfill({ response })
      }
    })
    await page.getByRole('button', { name: 'Load more feedback', exact: true }).click()
    await paginationStarted.promise
    const search = page.getByLabel('Search feedback', { exact: true })
    await search.fill(slowQuery)
    await search.press('Enter')
    await slowStarted.promise
    const more = page.getByRole('button', { name: 'Load more feedback', exact: true })
    await expect(more).toBeDisabled()
    pagination.resolve()
    await paginationFinished.promise
    await expect(page.locator('article.post-row')).toHaveCount(20)
    await search.fill(latestQuery)
    await search.press('Enter')
    await expect(page.getByRole('link', { name: latestQuery, exact: true })).toBeVisible()
    slow.resolve()
    await slowFinished.promise
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    await expect(page.locator('article.post-row')).toHaveCount(1)
    await expect(page.getByRole('link', { name: latestQuery, exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: slowQuery, exact: true })).toHaveCount(0)
  } finally {
    pagination.resolve()
    slow.resolve()
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('detail topic and feedback-type chips open the filtered community feed', async ({ page }) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const topic = topics[0]!
  const intent = feedbackIntents[0]!
  try {
    const post = await createFeedbackPost({
      authorId: member.user.id,
      title: 'Detail chip navigation fixture',
      classification: classification({ topicId: topic.id, intent: intent.value }),
    })
    for (const filter of [
      { name: `Filter by topic: ${topic.name}`, key: 'topics', value: topic.id },
      { name: `Filter by feedback type: ${intent.label}`, key: 'intents', value: intent.value },
    ]) {
      await page.goto(`/feedback/${post.publicId}`)
      await page.getByRole('link', { name: filter.name, exact: true }).click()
      await expect.poll(() => new URL(page.url()).pathname).toBe('/feedback')
      await expect
        .poll(() => Object.fromEntries(new URL(page.url()).searchParams))
        .toEqual({ [filter.key]: filter.value })
      await expect(page.getByRole('link', { name: post.title, exact: true })).toBeVisible()
    }
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('removing a topic preserves text entered before the search debounce finishes', async ({
  page,
}) => {
  const topic = getTopic('abilities')!
  const originalQuery = 'Original search'
  const pendingQuery = 'Pending search'
  await page.goto(`/feedback?${new URLSearchParams({ q: originalQuery, topics: topic.id })}`)
  const topicChip = page.getByRole('button', { name: `Remove topic: ${topic.name}`, exact: true })
  await expect(topicChip).toBeVisible()
  await page.clock.install()
  await page.clock.pauseAt(new Date())
  const search = page.getByRole('searchbox', { name: 'Search feedback' })
  await search.fill(pendingQuery)
  expect(new URL(page.url()).searchParams.get('q')).toBe(originalQuery)
  await topicChip.click()
  await page.clock.resume()
  await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe(pendingQuery)
  await expect.poll(() => new URL(page.url()).searchParams.has('topics')).toBe(false)
  await expect(search).toHaveValue(pendingQuery)
  await expect(
    page.getByRole('button', { name: `Remove search: ${pendingQuery}`, exact: true }),
  ).toBeVisible()
})

test('multi-filter links retain each selection through chip removal and history', async ({
  page,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const prefix = 'Linked-filter fixture'
  const first = getTopic('abilities')!
  const second = getTopic('items')!
  const experience = feedbackIntents.find((item) => item.value === 'experience')!
  const broken = feedbackIntents.find((item) => item.value === 'broken')!
  try {
    for (const [topic, intent] of [
      [first, experience],
      [second, broken],
    ] as const) {
      await createFeedbackPost({
        authorId: member.user.id,
        title: `${prefix} ${topic.id}`,
        classification: classification({ topicId: topic.id, intent: intent.value }),
      })
    }
    await page.goto(
      `/feedback?${new URLSearchParams({
        topics: `${first.id},${second.id}`,
        intents: `${experience.value},${broken.value}`,
        q: prefix,
      })}`,
    )
    const rows = page.locator('article.post-row')
    const topicSelect = page.getByRole('combobox', { name: 'Topic', exact: true })
    const typeSelect = page.getByRole('combobox', { name: 'Feedback type', exact: true })
    const firstChip = page.getByRole('button', { name: `Remove topic: ${first.name}`, exact: true })
    const experienceChip = page.getByRole('button', {
      name: `Remove feedback type: ${experience.label}`,
      exact: true,
    })
    await expect(rows).toHaveCount(2)
    await expect(topicSelect).toHaveValue('')
    await expect(typeSelect).toHaveValue('')
    await expect(firstChip).toBeVisible()
    await expect(experienceChip).toBeVisible()
    await firstChip.click()
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(`${prefix} ${second.id}`)
    await expect(topicSelect).toHaveValue('')
    await page.goBack()
    await expect(rows).toHaveCount(2)
    await expect(firstChip).toBeVisible()
    await page.goForward()
    await expect(rows).toHaveCount(1)
    await expect(firstChip).toHaveCount(0)
    await page.reload()
    await expect(topicSelect).toHaveValue('')
    await expect(experienceChip).toBeVisible()
    await experienceChip.click()
    await expect(typeSelect).toHaveValue('')
    await expect(rows).toHaveCount(1)
    expect(new URL(page.url()).searchParams.get('q')).toBe(prefix)
    expect(new URL(page.url()).searchParams.get('topics')).toBe(second.id)
    await expect.poll(() => new URL(page.url()).searchParams.get('intents')).toBe(broken.value)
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

test('feed keeps its full-width search panel above results at every width', async ({
  page,
}, testInfo) => {
  await page.goto('/feedback')
  const filters = page.getByRole('search', { name: 'Filter feedback' })
  const results = page.getByRole('region', { name: 'Feedback results' })
  const search = page.getByRole('searchbox', { name: 'Search feedback' })
  await search.fill('remember this search')
  for (const width of [1920, 900, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(filters).toBeVisible()
    await expect(search).toHaveValue('remember this search')
    const filterBox = (await filters.boundingBox())!
    const resultBox = (await results.boundingBox())!
    expect(resultBox.y).toBeGreaterThan(filterBox.y + filterBox.height)
    expect(Math.abs(resultBox.width - filterBox.width)).toBeLessThan(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.getByRole('button', { name: 'Clear filters', exact: true }).focus()
    await expect(page.getByRole('button', { name: 'Clear filters', exact: true })).toBeInViewport()
  }
  await page.screenshot({ path: testInfo.outputPath('feed-mobile-filters.png'), fullPage: true })
})

test('feed dates automatically filter, restore history and clear to all time', async ({
  page,
  request,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const prefix = 'Date search fixture'
  try {
    for (const [label, createdAt] of [
      ['inside', '2025-03-10T23:59:59.999Z'],
      ['outside', '2025-03-11T00:00:00.000Z'],
    ] as const) {
      await createFeedbackPost({
        authorId: member.user.id,
        title: `${prefix} ${label}`,
        createdAt: new Date(createdAt),
      })
    }
    await page.goto(`/feedback?${new URLSearchParams({ q: prefix })}`)
    const rows = page.locator('article.post-row')
    const range = page.getByRole('combobox', { name: 'Date range' })
    await expect(range).toHaveValue('all')
    await expect(rows).toHaveCount(2)
    await range.selectOption('custom')
    await page.getByLabel('From', { exact: true }).fill('2025-03-10')
    await page.getByLabel('To', { exact: true }).fill('2025-03-10')
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(`${prefix} inside`)
    const dateChip = page.getByRole('button', { name: 'Remove date range', exact: true })
    await expect(dateChip).toHaveText('2025-03-10 – 2025-03-10 ×')
    await page.reload()
    await expect(range).toHaveValue('custom')
    await expect(page.getByLabel('From', { exact: true })).toHaveValue('2025-03-10')
    await range.selectOption('7')
    await expect(page.getByRole('heading', { name: 'No feedback found' })).toBeVisible()
    expect(new URL(page.url()).searchParams.get('days')).toBe('7')
    await page.goBack()
    await expect(rows).toHaveCount(1)
    await expect(range).toHaveValue('custom')
    await page.goForward()
    await expect(range).toHaveValue('7')
    await expect(dateChip).toHaveText('Last 7 days ×')
    await dateChip.click()
    await expect(range).toHaveValue('all')
    await expect(rows).toHaveCount(2)
    expect(new URL(page.url()).searchParams.get('q')).toBe(prefix)
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
    await expect(page).toHaveURL(/\/feedback$/)
    await expect(range).toHaveValue('all')
    await expect(page.getByRole('searchbox', { name: 'Search feedback' })).toHaveValue('')
    await expect(page.getByRole('link', { name: `${prefix} outside`, exact: true })).toBeVisible()

    await range.selectOption('custom')
    await page.getByLabel('From', { exact: true }).fill('2025-03-11')
    await page.getByLabel('To', { exact: true }).fill('2025-03-10')
    await expect(page.getByRole('alert')).toContainText('ordered date range')
    await expect(page.getByLabel('To', { exact: true })).toBeFocused()
    expect(new URL(page.url()).searchParams.get('from')).not.toBe('2025-03-11')
    expect((await request.get('/api/feedback/posts?from=2025-03-11&to=2025-03-10')).status()).toBe(
      400,
    )
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('wide feed keeps search controls visible while scrolling results', async ({ page }) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const prefix = 'Scrolling search fixture'
  try {
    for (let index = 0; index < 21; index++) {
      await createFeedbackPost({ authorId: member.user.id, title: `${prefix} ${index}` })
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/feedback?${new URLSearchParams({ q: prefix })}`)
    await expect(page.locator('article.post-row')).toHaveCount(20)
    const results = page.getByRole('region', { name: 'Feedback results' })
    await results.scrollIntoViewIfNeeded()
    await results.focus()
    await results.press('End')
    await expect.poll(() => results.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
    await expect(page.getByRole('button', { name: 'Load more feedback' })).toBeInViewport()
    await expect(page.getByRole('searchbox', { name: 'Search feedback' })).toBeInViewport()
    await expect(
      page.getByRole('heading', { name: 'Community feedback', exact: true }),
    ).toBeInViewport()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('invalid date URLs explain recovery without widening the feed', async ({ page }) => {
  for (const query of ['days=7&days=30', 'from=2025-02-30&to=2025-03-01']) {
    await page.goto(`/feedback?${query}`)
    await expect(page.getByRole('alert')).toContainText('Use Clear filters')
    await expect(page.locator('article.post-row')).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
    await expect(page).toHaveURL(/\/feedback$/)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByRole('combobox', { name: 'Date range' })).toHaveValue('all')
  }
})
