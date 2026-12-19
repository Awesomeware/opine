import { expect, test } from '@playwright/test'

test('moderation users table supports keyboard sorting and count drill-downs at volume', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-moderation-tables--users&viewMode=story')
  const table = page.getByRole('region', { name: 'Moderated users' }).getByRole('table')
  await expect(table.getByRole('row')).toHaveCount(26)
  await expect(table.getByRole('row').nth(1)).toContainText('Avery')
  const sort = table.getByRole('button', { name: 'Timeouts', exact: true })
  await sort.focus()
  await page.keyboard.press('Enter')
  await expect(sort).toBeFocused()
  await expect(table.getByRole('columnheader', { name: /Timeouts/ })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(table.getByRole('row').nth(1)).toContainText('Member 09')
  await table
    .getByRole('row')
    .nth(1)
    .getByRole('button', { name: /actions for/ })
    .click()
  await expect(page.getByRole('status')).toHaveText('Selected Member 09')
})

test('moderation feedback preserves unavailable status and separate inspection actions', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-moderation-tables--feedback&viewMode=story')
  const hidden = page.getByRole('row').filter({ hasText: 'Unavailable feedback' })
  await expect(hidden.getByRole('cell', { name: 'Unavailable', exact: true })).toBeVisible()
  await expect(hidden.getByRole('button', { name: 'Inspect', exact: true })).toHaveCount(0)
  const deleted = page.getByRole('row').filter({ hasText: 'A deleted feedback title' })
  await expect(deleted.getByRole('link')).toHaveCount(0)
  await deleted.getByRole('button', { name: 'Inspect', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Inspect feedback-b')
})

test('moderation event notes expand with keyboard without cluttering closed rows', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-moderation-tables--events&viewMode=story')
  const note = page.getByText('Private note: Repeated promotional posts', { exact: false })
  await expect(note).not.toBeVisible()
  const summary = page.locator('summary').filter({ hasText: 'Note' })
  await summary.focus()
  await page.keyboard.press('Enter')
  await expect(note).toBeVisible()
  await expect(
    page.getByText('00000000-0000-4000-8000-000000000001', { exact: false }),
  ).toBeVisible()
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
