import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { userRole } from '../../../auth/server/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { feedbackPost } from '../../server/schema.ts'
import type { FeedbackAnalytics } from '../../shared/analytics/contracts.ts'
import { getTopic } from '../../shared/games/index.ts'
import { classification, createFeedbackPost } from '../fixtures.ts'

test.afterAll(closeDatabase)

function previousWeek() {
  const monday = new Date()
  monday.setUTCHours(0, 0, 0, 0)
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7) - 7)
  return monday
}

test('public analytics validates queries and excludes review state for every caller', async ({
  request,
}) => {
  const endpoint = '/api/feedback/analytics'
  for (const query of [
    'days=3',
    'days=7&days=30',
    'weeks=8',
    'unexpected=true',
    'page=0',
    'chart=unknown',
  ]) {
    expect((await request.get(`${endpoint}?${query}`)).status(), query).toBe(400)
  }
  expect((await request.get(endpoint)).status()).toBe(200)
  const member = await createMember({ seed: `${test.info().title}:member` })
  const manager = await createMember({
    seed: `${test.info().title}:manager`,
    roles: ['community-manager'],
  })
  const administrator = await createMember({
    seed: `${test.info().title}:administrator`,
    roles: ['administrator'],
  })
  const post = await createFeedbackPost({
    authorId: member.user.id,
    title: 'Analytics privacy fixture',
    createdAt: previousWeek(),
  })
  const headers = (cookie: string) => ({ cookie, origin: process.env.BETTER_AUTH_URL! })
  try {
    const reviewed = await request.put(`/api/feedback/posts/${post.publicId}/review`, {
      headers: headers(manager.cookieHeader),
      data: { label: 'needs_action' },
    })
    expect(reviewed.status()).toBe(200)
    for (const actor of [undefined, member, manager, administrator]) {
      const response = await request.get(
        `${endpoint}?q=Analytics%20privacy%20fixture`,
        actor ? { headers: headers(actor.cookieHeader) } : {},
      )
      expect(response.status()).toBe(200)
      const analytics: FeedbackAnalytics = await response.json()
      expect(analytics.results.total).toBe(1)
      expect(analytics.results.posts[0]?.publicId).toBe(post.publicId)
      for (const field of [
        'label',
        'reviewedAt',
        'reviewedBy',
        'commentsSinceResponse',
        'needsFollowUp',
      ]) {
        expect(analytics.results.posts[0]).not.toHaveProperty(field)
      }
      expect(JSON.stringify(analytics)).not.toContain('needs_action')
    }
    expect(
      (
        await request.get('/api/feedback/review', { headers: headers(administrator.cookieHeader) })
      ).status(),
    ).toBe(403)
    await getDatabase().delete(userRole).where(eq(userRole.userId, manager.user.id))
    expect((await request.get(endpoint, { headers: headers(manager.cookieHeader) })).status()).toBe(
      200,
    )
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    for (const actor of [member, manager, administrator]) await actor.cleanup()
  }
})

test('public statistics drills into named subjects, broader search, periods and pages with restorable URLs', async ({
  page,
}) => {
  const manager = await createMember({
    seed: `${test.info().title}:manager`,
    roles: ['community-manager'],
  })
  const monday = previousWeek()
  try {
    for (let index = 0; index < 11; index++) {
      await createFeedbackPost({
        authorId: manager.user.id,
        title: `Named class report ${index + 1}`,
        description: 'A class-specific combat observation.',
        createdAt: new Date(monday.getTime() + index * 60_000),
        classification: classification({
          topicId: 'abilities',
          intent: index === 0 ? 'broken' : 'adjust',
          details: { classes: 'Journey Druid' },
        }),
      })
    }
    const suggestion = await createFeedbackPost({
      authorId: manager.user.id,
      title: 'Journey Druid interface suggestion',
      description: 'Show remaining healing duration more clearly.',
      createdAt: new Date(monday.getTime() + 12 * 60_000),
      classification: classification({ intent: 'suggest' }),
    })
    await page.goto('/feedback')
    await page.getByRole('link', { name: 'Statistics', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Statistics', exact: true })).toBeVisible()
    const subject = page.getByRole('button', {
      name: 'Journey Druid, class, 11 posts',
      exact: true,
    })
    await subject.focus()
    await subject.press('Enter')
    await expect.poll(() => new URL(page.url()).searchParams.get('subject')).toBe('journey druid')
    await expect(page.getByText('11 matching posts', { exact: true })).toBeVisible()
    await expect(subject).toBeFocused()
    await expect(
      page.getByRole('link', { name: 'Named class report 11', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Named class report 1', exact: true })).toHaveCount(
      0,
    )
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(page).toHaveURL(/page=2/)
    await expect(
      page.getByRole('link', { name: 'Named class report 1', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Explore feedback', exact: true })).toBeFocused()
    await page.goBack()
    await expect(
      page.getByRole('link', { name: 'Named class report 11', exact: true }),
    ).toBeVisible()
    await page
      .getByRole('searchbox', { name: 'Search feedback', exact: true })
      .fill('Journey Druid')
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
    await expect(page.getByText('11 matching posts', { exact: true })).toBeVisible()
    expect(new URL(page.url()).searchParams.get('subject')).toBe('journey druid')
    await page.getByRole('button', { name: 'Remove class: Journey Druid', exact: true }).click()
    await expect(page.getByText('12 matching posts', { exact: true })).toBeVisible()
    expect(new URL(page.url()).searchParams.has('subject')).toBe(false)
    await expect(page.getByRole('link', { name: suggestion.title, exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('searchbox', { name: 'Search feedback', exact: true })).toHaveValue(
      'Journey Druid',
    )
    await page.getByRole('link', { name: suggestion.title, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/feedback/${suggestion.publicId}$`))
    await page.goBack()
    await expect(page.getByText('12 matching posts', { exact: true })).toBeVisible()
    const bugBucket = page.getByRole('button', { name: /: 1 bug reports,/ })
    await bugBucket.focus()
    await bugBucket.press('Enter')
    await expect(page.getByText('1 matching posts', { exact: true })).toBeVisible()
    await expect(bugBucket).toBeFocused()
    await expect
      .poll(() => new URL(page.url()).searchParams.get('bucket'))
      .toBe(monday.toISOString().slice(0, 10))
    expect(new URL(page.url()).searchParams.has('intent')).toBe(false)
    expect(new URL(page.url()).searchParams.get('q')).toBe('Journey Druid')
    await expect(page.getByLabel('Results period', { exact: true })).toHaveValue(
      monday.toISOString().slice(0, 10),
    )
    await expect(
      page.getByRole('link', { name: 'Named class report 1', exact: true }),
    ).toBeVisible()
    const charts = page.getByRole('group', { name: 'Chart content', exact: true })
    const feedback = charts.getByRole('button', { name: 'All feedback', exact: true })
    await feedback.focus()
    await feedback.press('Enter')
    await expect(feedback).toHaveAttribute('aria-pressed', 'true')
    await expect(feedback).toBeFocused()
    await expect(
      page.getByRole('heading', { name: 'Feedback posts over time', exact: true }),
    ).toBeVisible()
    await expect(page.getByText('12 matching posts', { exact: true })).toBeVisible()
    expect(new URL(page.url()).searchParams.get('chart')).toBe('feedback')
    await expect.poll(() => new URL(page.url()).searchParams.has('bucket')).toBe(false)
    expect(new URL(page.url()).searchParams.has('intent')).toBe(false)
    const feedbackBucket = page.getByRole('button', { name: /: 12 feedback posts,/ })
    await feedbackBucket.focus()
    await feedbackBucket.press('Enter')
    await expect(feedbackBucket).toBeFocused()
    await expect(page.getByText('12 matching posts', { exact: true })).toBeVisible()
    await expect
      .poll(() => new URL(page.url()).searchParams.get('bucket'))
      .toBe(monday.toISOString().slice(0, 10))
    expect(new URL(page.url()).searchParams.has('intent')).toBe(false)
    await page.reload()
    await expect(feedback).toHaveAttribute('aria-pressed', 'true')
    await expect(feedbackBucket).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('12 matching posts', { exact: true })).toBeVisible()
    const bugs = charts.getByRole('button', { name: 'Bug Reports', exact: true })
    await bugs.focus()
    await bugs.press('Space')
    await expect(bugs).toHaveAttribute('aria-pressed', 'true')
    await expect(bugs).toBeFocused()
    await expect.poll(() => new URL(page.url()).searchParams.has('bucket')).toBe(false)
    await page.goBack()
    await expect(feedback).toHaveAttribute('aria-pressed', 'true')
    await expect(feedbackBucket).toHaveAttribute('aria-pressed', 'true')
    await page.goForward()
    await expect(bugs).toHaveAttribute('aria-pressed', 'true')
    const monthly = page.getByRole('button', { name: 'Monthly', exact: true })
    await monthly.focus()
    await monthly.press('Enter')
    await expect(monthly).toHaveAttribute('aria-pressed', 'true')
    await expect(monthly).toBeFocused()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, manager.user.id))
    await manager.cleanup()
  }
})

test('member statistics defaults to thirty days and restores seven-day filters', async ({
  page,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const now = Date.now()
  try {
    const recent = await createFeedbackPost({
      authorId: member.user.id,
      title: 'Rolling range current report',
      createdAt: new Date(now - 60_000),
    })
    const older = await createFeedbackPost({
      authorId: member.user.id,
      title: 'Rolling range ten-day report',
      createdAt: new Date(now - 10 * 86_400_000),
    })
    await page.context().addCookies([member.cookie])
    await page.goto('/feedback/dashboard?q=Rolling%20range')
    await expect(page.getByLabel('Date range', { exact: true })).toHaveValue('30')
    await expect(page.getByRole('link', { name: 'Statistics', exact: true })).toBeVisible()
    await expect(page.getByText('2 matching posts', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: recent.title, exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: older.title, exact: true })).toBeVisible()
    await page.goto('/feedback/dashboard?q=Rolling%20range&days=7')
    await expect.poll(() => new URL(page.url()).searchParams.get('days')).toBe('7')
    await expect(page.getByText('1 matching posts', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: recent.title, exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: older.title, exact: true })).toHaveCount(0)
    await page.reload()
    await expect(page.getByLabel('Date range', { exact: true })).toHaveValue('7')
    await expect(page.getByText('1 matching posts', { exact: true })).toBeVisible()
    await page.goto('/feedback/dashboard?q=Rolling%20range')
    await expect(page.getByText('2 matching posts', { exact: true })).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('shared filters scope totals, topics, trends and results with inclusive custom dates', async ({
  page,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  const start = previousWeek()
  const end = new Date(start.getTime() + 86_400_000 - 1)
  const selectedDate = start.toISOString().slice(0, 10)
  const topicName = getTopic('abilities')!.name
  const searchTerm = 'Shared statistics journey'
  try {
    const first = await createFeedbackPost({
      authorId: member.user.id,
      title: `${searchTerm} start`,
      createdAt: start,
      classification: classification({ topicId: 'abilities', intent: 'broken' }),
    })
    const last = await createFeedbackPost({
      authorId: member.user.id,
      title: `${searchTerm} end`,
      createdAt: end,
      classification: classification({ topicId: 'abilities', intent: 'broken' }),
    })
    await createFeedbackPost({
      authorId: member.user.id,
      title: `${searchTerm} another intent`,
      createdAt: start,
      classification: classification({ topicId: 'abilities', intent: 'adjust' }),
    })
    await createFeedbackPost({
      authorId: member.user.id,
      title: `${searchTerm} another topic`,
      createdAt: start,
      classification: classification({ topicId: 'general', intent: 'broken' }),
    })
    await createFeedbackPost({
      authorId: member.user.id,
      title: `${searchTerm} outside dates`,
      createdAt: new Date(start.getTime() - 1),
      classification: classification({ topicId: 'abilities', intent: 'broken' }),
    })
    await page.goto('/feedback/dashboard')
    await page.getByRole('searchbox', { name: 'Search feedback', exact: true }).fill(searchTerm)
    const apply = page.getByRole('button', { name: 'Apply filters', exact: true })
    await apply.click()
    await expect(page.getByText('5 matching posts', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Feedback by topic', exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: `${topicName}, 4 posts`, exact: true }).click()
    await expect(page.getByLabel('Topic', { exact: true })).toHaveValue('abilities')
    await expect(page.getByText('4 matching posts', { exact: true })).toBeVisible()
    await page.getByLabel('Feedback type', { exact: true }).selectOption('broken')
    await page.getByLabel('Date range', { exact: true }).selectOption('custom')
    await page.getByLabel('From', { exact: true }).fill(selectedDate)
    await page.getByLabel('To', { exact: true }).fill(selectedDate)
    await apply.click()
    await expect(page.getByText('2 matching posts', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: first.title, exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: last.title, exact: true })).toBeVisible()
    await expect(page.getByText('Feedback posts', { exact: true }).locator('..')).toContainText('2')
    await expect(page.getByText('Bug reports', { exact: true }).locator('..')).toContainText('2')
    await expect(
      page.getByRole('button', { name: `${topicName}, 2 posts`, exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /: 2 bug reports,/ })).toBeVisible()
    await page.getByLabel('Results period', { exact: true }).selectOption(selectedDate)
    await expect.poll(() => new URL(page.url()).searchParams.get('bucket')).toBe(selectedDate)
    expect(new URL(page.url()).searchParams.get('intent')).toBe('broken')
    expect(new URL(page.url()).searchParams.get('q')).toBe(searchTerm)
    await page.reload()
    await expect(page.getByLabel('Date range', { exact: true })).toHaveValue('custom')
    await expect(page.getByLabel('From', { exact: true })).toHaveValue(selectedDate)
    await expect(page.getByLabel('To', { exact: true })).toHaveValue(selectedDate)
    await expect(page.getByLabel('Results period', { exact: true })).toHaveValue(selectedDate)
    await expect(page.getByText('2 matching posts', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Remove selected period', exact: true }).click()
    await expect(page.getByLabel('Results period', { exact: true })).toHaveValue('')
    await page.goBack()
    await expect(page.getByLabel('Results period', { exact: true })).toHaveValue(selectedDate)
    await page.goBack()
    await expect(page.getByLabel('Results period', { exact: true })).toHaveValue('')
    await page.goBack()
    await expect(page.getByLabel('Date range', { exact: true })).toHaveValue('30')
    await expect(page.getByLabel('Feedback type', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('Topic', { exact: true })).toHaveValue('abilities')
    await expect(page.getByText('4 matching posts', { exact: true })).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('public statistics preserves filters through failure and ignores a late superseded response', async ({
  page,
}) => {
  const administrator = await createMember({
    seed: `${test.info().title}:administrator`,
    roles: ['administrator'],
  })
  let releaseSlow: (() => void) | undefined
  let slowStarted: (() => void) | undefined
  const started = new Promise<void>((resolve) => {
    slowStarted = resolve
  })
  const released = new Promise<void>((resolve) => {
    releaseSlow = resolve
  })
  try {
    const post = await createFeedbackPost({
      authorId: administrator.user.id,
      title: 'Dashboard recovery marker',
      createdAt: previousWeek(),
    })
    await page.route('**/api/feedback/analytics?**', (route) =>
      route.fulfill({ status: 503, json: {} }),
    )
    await page.goto('/feedback/dashboard?q=Dashboard%20recovery%20marker')
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('searchbox', { name: 'Search feedback', exact: true })).toHaveValue(
      'Dashboard recovery marker',
    )
    await expect(page.getByLabel('Date range', { exact: true })).toBeVisible()
    await page.unroute('**/api/feedback/analytics?**')
    await page.getByRole('button', { name: 'Retry', exact: true }).click()
    await expect(page.getByRole('link', { name: post.title, exact: true })).toBeVisible()
    await expect(page.getByRole('searchbox', { name: 'Search feedback', exact: true })).toHaveValue(
      'Dashboard recovery marker',
    )
    await page.route('**/api/feedback/analytics?**', async (route) => {
      if (new URL(route.request().url()).searchParams.get('q') !== 'missing slow result')
        return route.continue()
      const response = await route.fetch()
      slowStarted!()
      await released
      await route.fulfill({ response })
    })
    const search = page.getByRole('searchbox', { name: 'Search feedback', exact: true })
    await search.fill('missing slow result')
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
    await started
    await search.fill('Dashboard recovery marker')
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
    await expect(page.getByRole('link', { name: post.title, exact: true })).toBeVisible()
    const lateResponse = page.waitForResponse(
      (response) => new URL(response.url()).searchParams.get('q') === 'missing slow result',
    )
    releaseSlow!()
    await (await lateResponse).finished()
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        }),
    )
    await expect(page.getByRole('link', { name: post.title, exact: true })).toBeVisible()
    await expect(page.getByText('1 matching posts', { exact: true })).toBeVisible()
  } finally {
    releaseSlow?.()
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, administrator.user.id))
    await administrator.cleanup()
  }
})
