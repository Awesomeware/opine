import { expect, test } from '@playwright/test'

test('dashboard drills into subjects, searches across intents and preserves keyboard focus', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--default&viewMode=story')
  const druid = page.getByRole('button', { name: /^Druid, class,/ })
  await druid.focus()
  await page.keyboard.press('Enter')
  await expect(druid).toBeFocused()
  await expect(druid).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status').filter({ hasText: 'matching posts' })).toHaveText(
    '12 matching posts',
  )
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  const chip = page.getByRole('button', { name: 'Remove class: Druid' })
  await chip.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeFocused()
  await page.getByRole('searchbox', { name: 'Search feedback' }).fill('Harm Touch')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('6 matching posts')
  await expect(
    page.getByRole('link', { name: 'Harm Touch is too weak below level 40' }).first(),
  ).toHaveAttribute('href', /^\/feedback\//)
})

test('chart buckets select bugs and monthly periods, with zero and error states', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--default&viewMode=story')
  const bar = page.getByRole('group', { name: 'Bug reports by period' }).getByRole('button').first()
  await bar.focus()
  await page.keyboard.press('Enter')
  await expect(bar).toBeFocused()
  await expect(page.getByLabel('Feedback type')).toHaveValue('broken')
  await expect(page.getByRole('button', { name: 'Remove selected period' })).toBeVisible()
  await page.getByRole('button', { name: 'Monthly', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove selected period' })).toHaveCount(0)
  await expect(
    page.getByRole('group', { name: 'Bug reports by period' }).getByRole('button'),
  ).toHaveCount(2)
  await page.goto('/iframe.html?id=feedback-dashboard--empty&viewMode=story')
  await expect(page.getByText('No named subjects in this period.')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('0 matching posts')
  await page.goto('/iframe.html?id=feedback-dashboard--error&viewMode=story')
  await expect(page.getByRole('alert')).toContainText('Could not load dashboard')
  await expect(page.getByRole('button', { name: 'Retry' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeEnabled()
})

test('dashboard reflows at narrow widths', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await page.goto('/iframe.html?id=feedback-dashboard--default&viewMode=story')
  await expect(page.getByRole('heading', { name: 'Statistics' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Abilities', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Rampage, ability,/ })).toBeVisible()
})

test('dashboard restores focus after asynchronous filter replacement', async ({ page }) => {
  await page.goto('/iframe.html?id=feedback-dashboard--loading-interaction&viewMode=story')
  const monthly = page.getByRole('button', { name: 'Monthly', exact: true })
  await monthly.focus()
  await page.keyboard.press('Enter')
  await expect(monthly).toHaveAttribute('aria-pressed', 'true')
  await expect(monthly).toBeFocused()
  const druid = page.getByRole('button', { name: /^Druid, class,/ })
  await druid.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'matching posts' })).toHaveText(
    '12 matching posts',
  )
  await expect(druid).toBeFocused()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Explore feedback' })).toBeFocused()
})

test('feedback chart switches by keyboard and clears the previous bug drilldown', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--loading-interaction&viewMode=story')
  await page
    .getByRole('group', { name: 'Bug reports by period' })
    .getByRole('button')
    .first()
    .click()
  await expect(page.getByLabel('Feedback type')).toHaveValue('broken')
  const feedback = page.getByRole('button', { name: 'All feedback', exact: true })
  await feedback.focus()
  await feedback.press('Enter')
  await expect(feedback).toHaveAttribute('aria-pressed', 'true')
  await expect(feedback).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Feedback posts over time' })).toBeVisible()
  await expect(page.getByLabel('Feedback type')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Remove selected period' })).toHaveCount(0)
  await page
    .getByRole('group', { name: 'Feedback posts by period' })
    .getByRole('button')
    .first()
    .click()
  await expect(page.getByLabel('Feedback type')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Remove selected period' })).toBeVisible()
})
