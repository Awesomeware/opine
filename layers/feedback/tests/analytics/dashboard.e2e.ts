import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { userRole } from '../../../auth/server/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { feedbackPost } from '../../server/schema.ts'
import type { FeedbackAnalytics } from '../../shared/analytics/contracts.ts'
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

test('public statistics shows summaries without exploration controls', async ({ page }) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  try {
    await createFeedbackPost({
      authorId: member.user.id,
      title: 'Statistics summary fixture',
      createdAt: previousWeek(),
      classification: classification({
        topicId: 'abilities',
        intent: 'broken',
        details: { classes: 'Journey Druid' },
      }),
    })
    await page.goto('/feedback')
    await page.getByRole('link', { name: 'Statistics', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Statistics', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'All feedback', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByRole('button', { name: 'Monthly', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const chart = page.getByRole('group', { name: 'Feedback posts by period' })
    await expect(chart).toBeVisible()
    await expect(chart.getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('searchbox')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Explore feedback', exact: true })).toHaveCount(
      0,
    )
    await expect(
      page.getByRole('link', { name: 'Statistics summary fixture', exact: true }),
    ).toHaveCount(0)
    const topics = page.getByRole('region', { name: 'Feedback by topic', exact: true })
    await expect(topics).toBeVisible()
    await expect(topics.locator('button, a, [tabindex]')).toHaveCount(0)
    const subject = page.getByRole('rowheader', { name: /^Journey Druid / })
    await expect(subject).toBeVisible()
    await expect(page.getByRole('button', { name: /Journey Druid/ })).toHaveCount(0)
    const originalUrl = page.url()
    await subject.click()
    await expect(page).toHaveURL(originalUrl)
    await page.getByRole('button', { name: 'Abilities', exact: true }).click()
    await expect(subject).toHaveCount(0)
    await page.getByRole('button', { name: 'Classes', exact: true }).click()
    await expect(subject).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('statistics chart choices preserve keyboard focus and restore through URL history', async ({
  page,
}) => {
  await page.goto('/feedback/dashboard')
  const bugs = page.getByRole('button', { name: 'Bug Reports', exact: true })
  await bugs.focus()
  await bugs.press('Space')
  await expect(bugs).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('group', { name: 'Bug reports by period' })).toBeVisible()
  await expect(bugs).toBeFocused()
  expect(new URL(page.url()).searchParams.get('chart')).toBe('bugs')
  const weekly = page.getByRole('button', { name: 'Weekly', exact: true })
  await weekly.focus()
  await weekly.press('Enter')
  await expect(weekly).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('group', { name: 'Bug reports by period' })).toBeVisible()
  await expect(weekly).toBeFocused()
  expect(new URL(page.url()).searchParams.get('period')).toBe('week')
  await page.reload()
  await expect(bugs).toHaveAttribute('aria-pressed', 'true')
  await expect(weekly).toHaveAttribute('aria-pressed', 'true')
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Monthly', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(bugs).toHaveAttribute('aria-pressed', 'true')
  await page.goForward()
  await expect(weekly).toHaveAttribute('aria-pressed', 'true')
})

test('member statistics ignores legacy exploration filters and retains its thirty-day window', async ({
  page,
}) => {
  const member = await createMember({ seed: `${test.info().title}:member` })
  try {
    await createFeedbackPost({
      authorId: member.user.id,
      title: 'Older statistics fixture',
      createdAt: new Date(Date.now() - 10 * 86_400_000),
      classification: classification({
        topicId: 'abilities',
        intent: 'adjust',
        details: { classes: 'Legacy Query Subject' },
      }),
    })
    await page.context().addCookies([member.cookie])
    await page.goto(
      '/feedback/dashboard?days=7&q=does-not-match&topicId=general&intent=broken&subjectType=class&subject=missing&bucket=2000-01-01&page=2&from=2000-01-01&to=2000-01-02',
    )
    await expect(page.getByRole('link', { name: 'Statistics', exact: true })).toBeVisible()
    await expect(page.getByRole('rowheader', { name: /^Legacy Query Subject / })).toBeVisible()
    await expect(page.getByText(/Last 30 days, ending now/)).toBeVisible()
    await page.reload()
    await expect(page.getByRole('rowheader', { name: /^Legacy Query Subject / })).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, member.user.id))
    await member.cleanup()
  }
})

test('statistics retries failed loads and ignores superseded chart responses', async ({ page }) => {
  await page.route('**/api/feedback/analytics?**', (route) =>
    route.fulfill({ status: 503, json: {} }),
  )
  await page.goto('/feedback/dashboard?chart=bugs&period=week')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute('**/api/feedback/analytics?**')
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Bug reports by period' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Weekly', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  let releaseSlow: () => void = () => {}
  let slowStarted: () => void = () => {}
  const started = new Promise<void>((resolve) => {
    slowStarted = resolve
  })
  const released = new Promise<void>((resolve) => {
    releaseSlow = resolve
  })
  try {
    await page.route('**/api/feedback/analytics?**', async (route) => {
      if (new URL(route.request().url()).searchParams.get('period') !== 'month')
        return route.continue()
      const response = await route.fetch()
      slowStarted()
      await released
      await route.fulfill({ response })
    })
    await page.getByRole('button', { name: 'Monthly', exact: true }).click()
    await started
    await page.getByRole('button', { name: 'Weekly', exact: true }).click()
    const chart = page.getByRole('group', { name: 'Bug reports by period' })
    await expect(chart).toBeVisible()
    await expect(page.getByRole('main').getByRole('status')).toHaveCount(0)
    const weeklyContent = await chart.textContent()
    const lateResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/feedback/analytics?') &&
        new URL(response.url()).searchParams.get('period') === 'month',
    )
    releaseSlow()
    await (await lateResponse).finished()
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        }),
    )
    await expect(chart).toHaveText(weeklyContent!)
    await expect(page.getByRole('button', { name: 'Weekly', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  } finally {
    releaseSlow()
  }
})
