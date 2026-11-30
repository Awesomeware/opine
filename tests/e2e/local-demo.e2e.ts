import { expect, test } from '@playwright/test'
import { localDemoPostIds, seedExampleData } from '../../layers/feedback/server/example-data.ts'
import { startLocalDemoLogin } from '../../scripts/local-demo.ts'
import { eq } from 'drizzle-orm'
import { feedbackPost } from '../../layers/feedback/server/schema.ts'
import { closeDatabase, getDatabase } from '../../server/db/index.ts'
import { resetDatabase } from '../../server/db/maintenance.ts'

const databaseUrl = process.env.OPINE_TEST_DATABASE_URL
if (!databaseUrl || process.env.DATABASE_URL !== databaseUrl) {
  throw new Error('Run with pnpm test:e2e to use an isolated database.')
}
const databaseName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1))

test.afterAll(closeDatabase)
test.afterEach(() => resetDatabase(databaseName))

test('local demo login opens populated manager queues and allows moderation', async ({
  page,
}, testInfo) => {
  await seedExampleData({ localDemo: true })
  const publicIds = await Promise.all(
    localDemoPostIds.map(async (id) => {
      const [post] = await getDatabase().select().from(feedbackPost).where(eq(feedbackPost.id, id))
      return post!.publicId
    }),
  )
  const login = await startLocalDemoLogin()
  try {
    expect(login.managerUrl).not.toBeNull()
    await page.goto(login.managerUrl!)
    await expect(page.getByRole('heading', { name: 'Local demo login' })).toBeVisible()
    await expect(page.getByText('Sign in as Morgan', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL('/feedback/review')
    await expect(page.getByLabel('Queue', { exact: true })).toHaveValue('all')
    await expect(page.locator(`a[href="/feedback/${publicIds[0]}"]`)).toBeVisible()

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
    await expect(page.locator(`a[href="/feedback/${publicIds[1]}"]`)).toBeVisible()
    await expect(page.locator(`a[href="/feedback/${publicIds[0]}"]`)).toHaveCount(0)

    await page.goto(`/feedback/${publicIds[2]}`)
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
    await page.goto(`/feedback/${publicIds[2]}`)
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
