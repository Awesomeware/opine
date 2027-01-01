import { storyUrl } from '../test-input'
import { expect, test } from '@playwright/test'

test('moderation users table supports keyboard sorting and count drill-downs', async ({ page }) => {
  const users = [
    {
      userId: 'frequent-actions',
      name: 'Frequent actions',
      protected: false,
      version: 1,
      restriction: null,
      totalActions: 8,
      timeoutCount: 1,
      banCount: 0,
    },
    {
      userId: 'frequent-timeouts',
      name: 'Frequent timeouts',
      protected: false,
      version: 1,
      restriction: null,
      totalActions: 5,
      timeoutCount: 4,
      banCount: 0,
    },
  ]
  await page.goto(storyUrl('feedback-moderation-tables--users', { users }))
  const table = page.getByRole('region', { name: 'Moderated users' }).getByRole('table')
  await expect(table.getByRole('row')).toHaveCount(users.length + 1)
  await expect(table.getByRole('row').nth(1)).toContainText('Frequent actions')
  const sort = table.getByRole('button', { name: 'Timeouts', exact: true })
  await sort.focus()
  await page.keyboard.press('Enter')
  await expect(sort).toBeFocused()
  await expect(table.getByRole('columnheader', { name: /Timeouts/ })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(table.getByRole('row').nth(1)).toContainText('Frequent timeouts')
  await table
    .getByRole('row')
    .nth(1)
    .getByRole('button', { name: /actions for/ })
    .click()
  await expect(page.getByRole('status')).toHaveText('Selected Frequent timeouts')
})

test('moderation feedback preserves unavailable status and separate inspection actions', async ({
  page,
}) => {
  const feedback = [
    {
      postId: 'deleted-post',
      publicId: 'deletedPost1',
      title: 'A deleted feedback title',
      archived: true,
      count: 1,
    },
    { postId: 'unavailable-post', publicId: null, title: null, archived: false, count: 1 },
  ]
  await page.goto(storyUrl('feedback-moderation-tables--feedback', { feedback }))
  const hidden = page.getByRole('row').filter({ hasText: 'Unavailable feedback' })
  await expect(hidden.getByRole('cell', { name: 'Unavailable', exact: true })).toBeVisible()
  await expect(hidden.getByRole('button', { name: 'Inspect', exact: true })).toHaveCount(0)
  const deleted = page.getByRole('row').filter({ hasText: 'A deleted feedback title' })
  await expect(deleted.getByRole('link')).toHaveCount(0)
  await deleted.getByRole('button', { name: 'Inspect', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Inspect deletedPost1')
})

test('moderation event notes expand with keyboard without cluttering closed rows', async ({
  page,
}) => {
  const noteText = 'Repeated promotional posts after a warning.'
  const interventionId = '00000000-0000-4000-8000-000000000001'
  const events = [
    {
      id: 'ban-event',
      createdAt: '2026-12-19T13:20:00Z',
      eventType: 'user.banned',
      actor: { id: 'manager', name: 'Manager' },
      target: { id: 'member', name: 'Member' },
      post: null,
      details: { interventionId, note: noteText, from: 'timeout', to: 'ban' },
    },
  ]
  await page.goto(storyUrl('feedback-moderation-tables--events', { events }))
  const note = page.getByText(`Private note: ${noteText}`, { exact: false })
  await expect(note).not.toBeVisible()
  const summary = page.locator('summary').filter({ hasText: 'Note' })
  await summary.focus()
  await page.keyboard.press('Enter')
  await expect(note).toBeVisible()
  await expect(page.getByText(interventionId, { exact: false })).toBeVisible()
  await expect(summary).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(note).not.toBeVisible()
})

for (const appearance of ['light', 'dark']) {
  test(`moderation tables keep narrow overflow inside the table in ${appearance} mode`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto(
      `/iframe.html?id=feedback-moderation-tables--users&viewMode=story&globals=appearance:${appearance}`,
    )
    const region = page.getByRole('region', { name: 'Moderated users' })
    await expect(region).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(await region.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
    await region.focus()
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
    await page.goto(
      `/iframe.html?id=feedback-moderation-tables--events&viewMode=story&globals=appearance:${appearance}`,
    )
    await expect(page.getByRole('region', { name: 'Moderation events' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('empty moderation tables retain column headings and concise empty states', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-moderation-tables--empty&viewMode=story')
  await expect(page.getByText('No matching users.', { exact: true })).toBeVisible()
  await expect(page.getByText('No matching feedback actions.', { exact: true })).toBeVisible()
  await expect(page.getByText('No matching moderation events.', { exact: true })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Status', exact: true })).toHaveCount(2)
})
