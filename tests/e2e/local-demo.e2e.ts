import { expect, test } from '@playwright/test'
import { seedExampleData } from '../../layers/feedback/server/example-data.ts'
import { startLocalDemoLogin } from '../../scripts/local-demo.ts'
import { eq, isNull } from 'drizzle-orm'
import { feedbackPost, feedbackReview } from '../../layers/feedback/server/schema.ts'
import { closeDatabase, getDatabase } from '../../server/db/index.ts'
import { resetDatabase } from '../../server/db/maintenance.ts'
import { createMember } from '../../layers/auth/tests/fixtures.ts'
import { userRole } from '../../layers/auth/server/schema.ts'
import { createFeedbackPost } from '../../layers/feedback/tests/fixtures.ts'

const databaseUrl = process.env.OPINE_TEST_DATABASE_URL
if (!databaseUrl || process.env.DATABASE_URL !== databaseUrl) {
  throw new Error('Run with pnpm test:e2e to use an isolated database.')
}
const databaseName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1))

test.afterAll(closeDatabase)
test.afterEach(() => resetDatabase(databaseName))

test('restricted statistics validates queries before denying anonymous and member access', async ({
  page,
  request,
}) => {
  const endpoint = '/api/feedback/analytics'
  expect((await request.get(`${endpoint}?days=3`)).status()).toBe(400)
  expect((await request.get(endpoint)).status()).toBe(401)
  await page.goto('/feedback')
  await expect(page.getByRole('link', { name: 'Statistics', exact: true })).toHaveCount(0)
  await page.goto('/feedback/dashboard')
  await expect(page.getByText(/community-manager.*administrator/i)).toBeVisible()
  await expect(page.getByRole('searchbox', { name: 'Search feedback', exact: true })).toHaveCount(0)

  const member = await createMember({ seed: `${test.info().title}:member` })
  try {
    const headers = { cookie: member.cookieHeader }
    expect((await request.get(`${endpoint}?days=3`, { headers })).status()).toBe(400)
    expect((await request.get(endpoint, { headers })).status()).toBe(403)
    await page.context().addCookies([member.cookie])
    await page.goto('/feedback')
    await expect(page.getByRole('link', { name: 'Statistics', exact: true })).toHaveCount(0)
    await page.goto('/feedback/dashboard')
    await expect(page.getByText(/community-manager.*administrator/i)).toBeVisible()
    await expect(page.getByRole('searchbox', { name: 'Search feedback', exact: true })).toHaveCount(
      0,
    )
  } finally {
    await member.cleanup()
  }
})

for (const role of ['community-manager', 'administrator'] as const) {
  test(`restricted statistics permits an independent ${role} role`, async ({ page, request }) => {
    const member = await createMember({ seed: `${test.info().title}:member`, roles: [role] })
    const post = await createFeedbackPost({
      authorId: member.user.id,
      title: 'Restricted statistics access marker',
    })
    try {
      const headers = { cookie: member.cookieHeader }
      expect((await request.get('/api/feedback/analytics', { headers })).status()).toBe(200)
      await page.context().addCookies([member.cookie])
      await page.goto('/feedback')
      await page.getByRole('link', { name: 'Statistics', exact: true }).click()
      await expect(page).toHaveURL('/feedback/dashboard')
      await expect(page.getByRole('heading', { name: 'Statistics', exact: true })).toBeVisible()
      await expect(page.getByRole('group', { name: 'Feedback posts by period' })).toBeVisible()

      if (role === 'community-manager') {
        await getDatabase().delete(userRole).where(eq(userRole.userId, member.user.id))
        expect((await request.get('/api/feedback/analytics', { headers })).status()).toBe(403)
        await page.reload()
        await expect(page.getByText(/community-manager.*administrator/i)).toBeVisible()
        await expect(page.getByRole('link', { name: 'Statistics', exact: true })).toHaveCount(0)
        await expect(page.getByRole('group', { name: 'Feedback posts by period' })).toHaveCount(0)
        await expect(
          page.getByRole('searchbox', { name: 'Search feedback', exact: true }),
        ).toHaveCount(0)
      }
    } finally {
      await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
      await member.cleanup()
    }
  })
}

test('local demo login opens populated manager queues and allows moderation', async ({
  page,
}, testInfo) => {
  await seedExampleData({ localDemo: true })
  const seededPosts = await getDatabase()
    .select({
      publicId: feedbackPost.publicId,
      lockedAt: feedbackPost.lockedAt,
      label: feedbackReview.label,
    })
    .from(feedbackPost)
    .leftJoin(feedbackReview, eq(feedbackReview.postId, feedbackPost.id))
    .where(isNull(feedbackPost.archivedAt))
  const needsAction = seededPosts.find((post) => post.label === 'needs_action')
  const otherFeedback = seededPosts.find((post) => post.label !== 'needs_action')
  const lockedFeedback = seededPosts.find((post) => post.lockedAt)
  expect(needsAction).toBeDefined()
  expect(otherFeedback).toBeDefined()
  expect(lockedFeedback).toBeDefined()
  const login = await startLocalDemoLogin()
  try {
    expect(login.managerUrl).not.toBeNull()
    await page.goto(login.managerUrl!)
    await expect(page.getByRole('heading', { name: 'Local demo login' })).toBeVisible()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL('/feedback/review')
    await expect(page.getByLabel('Queue', { exact: true })).toHaveValue('all')
    await expect(page.locator(`a[href="/feedback/${otherFeedback!.publicId}"]`)).toBeVisible()

    await expect(page.getByRole('heading', { name: 'All feedback', exact: true })).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'All feedback', exact: true }).getByRole('list'),
    ).toHaveCSS('list-style-type', 'none')
    await expect(
      page.getByRole('region', { name: 'All feedback', exact: true }).locator('time').first(),
    ).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('review-queue-desktop.png'), fullPage: true })
    await page.setViewportSize({ width: 320, height: 800 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    await page.screenshot({ path: testInfo.outputPath('review-queue-narrow.png'), fullPage: true })
    await page.getByLabel('Queue', { exact: true }).selectOption('needs_action')
    const apply = page.getByRole('button', { name: 'Apply queue filters', exact: true })
    await apply.focus()
    await apply.press('Enter')
    await expect(apply).toBeFocused()
    await expect(page.getByRole('heading', { name: 'Needs action', exact: true })).toBeVisible()
    await page.setViewportSize({ width: 1280, height: 720 })
    await expect(page.locator(`a[href="/feedback/${needsAction!.publicId}"]`)).toBeVisible()
    await expect(page.locator(`a[href="/feedback/${otherFeedback!.publicId}"]`)).toHaveCount(0)

    await page.goto(`/feedback/${lockedFeedback!.publicId}`)
    await page.getByRole('button', { name: 'Unlock feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Lock feedback', exact: true })).toBeVisible()
    await expect(page.getByText('Publish an official response', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Lock feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unlock feedback', exact: true })).toBeVisible()
    await page.reload()
    await expect(
      page.getByText('Locked · Contributions and changes are paused.', { exact: true }),
    ).toBeVisible()

    // The member link replaces the manager session using the same browser cookie flow.
    await page.goto(login.memberUrl)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL('/feedback')
    await page.goto(`/feedback/${lockedFeedback!.publicId}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Moderation', exact: true })).toHaveCount(0)
    await page.goto('/feedback/review')
    await expect(
      page.getByText('Sign in with a community-manager account to review feedback.', {
        exact: true,
      }),
    ).toBeVisible()
  } finally {
    await new Promise<void>((resolve) => login.server.close(() => resolve()))
  }
})
