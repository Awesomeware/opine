import { storyUrl } from '../test-input'
import { expect, test } from '@playwright/test'

test('statistics shows noninteractive breakdowns and retains subject category tabs', async ({
  page,
}) => {
  const subjects = [
    { type: 'class', key: 'class alpha', name: 'Class Alpha', posts: 1, bugs: 1 },
    { type: 'ability', key: 'ability beta', name: 'Ability Beta', posts: 1, bugs: 0 },
  ]
  await page.goto(storyUrl('feedback-dashboard--default', { data: { subjects } }))
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await expect(page.getByRole('form')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Explore feedback', exact: true })).toHaveCount(0)
  const topics = page.getByRole('region', { name: 'Feedback by topic', exact: true })
  await expect(topics).toBeVisible()
  await expect(topics.locator('button, a, [tabindex]')).toHaveCount(0)
  await expect(page.getByRole('rowheader', { name: /^Class Alpha / })).toBeVisible()
  await expect(page.getByRole('button', { name: /Class Alpha|Ability Beta/ })).toHaveCount(0)
  const abilities = page.getByRole('button', { name: 'Abilities', exact: true })
  await abilities.focus()
  await abilities.press('Enter')
  await expect(abilities).toBeFocused()
  await expect(abilities).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('rowheader', { name: /^Ability Beta / })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: /^Class Alpha / })).toHaveCount(0)
})

test('statistics defaults to all feedback monthly and chart bars cannot filter', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--default&viewMode=story')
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
  await expect(chart.locator('button, a, [tabindex]')).toHaveCount(0)
  await expect(page.getByLabel('Results period', { exact: true })).toHaveCount(0)
})

test('statistics empty and failed loads explain their state', async ({ page }) => {
  await page.goto('/iframe.html?id=feedback-dashboard--empty&viewMode=story')
  await expect(page.getByText('No named subjects in this period.')).toBeVisible()
  await page.goto('/iframe.html?id=feedback-dashboard--error&viewMode=story')
  await expect(page.getByRole('alert')).toContainText('Could not load dashboard')
  await expect(page.getByRole('button', { name: 'Retry' })).toBeEnabled()
})

test('statistics reflows at narrow widths', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  const subjects = [
    { type: 'ability', key: 'ability beta', name: 'Ability Beta', posts: 1, bugs: 0 },
  ]
  await page.goto(storyUrl('feedback-dashboard--default', { data: { subjects } }))
  await expect(page.getByRole('heading', { name: 'Statistics' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Abilities', exact: true }).click()
  await expect(page.getByRole('rowheader', { name: /^Ability Beta / })).toBeVisible()
})

test('chart choices retain keyboard focus after asynchronous replacement', async ({ page }) => {
  const filters = { days: 30, period: 'month', chart: 'feedback', page: 1 }
  await page.goto(storyUrl('feedback-dashboard--loading-interaction', { filters }))
  const weekly = page.getByRole('button', { name: 'Weekly', exact: true })
  await weekly.focus()
  await weekly.press('Enter')
  await expect(page.getByRole('group', { name: 'Feedback posts by period' })).toBeVisible()
  await expect(weekly).toHaveAttribute('aria-pressed', 'true')
  await expect(weekly).toBeFocused()
  const bugs = page.getByRole('button', { name: 'Bug Reports', exact: true })
  await bugs.focus()
  await bugs.press('Space')
  await expect(page.getByRole('group', { name: 'Bug reports by period' })).toBeVisible()
  await expect(bugs).toHaveAttribute('aria-pressed', 'true')
  await expect(bugs).toBeFocused()
  await expect
    .poll(async () => JSON.parse((await page.getByTestId('filters').textContent())!))
    .toEqual({ ...filters, period: 'week', chart: 'bugs' })
})

test('chart content and period controls retain spacing and distinct selected colors', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--default&viewMode=story')
  for (const name of ['Chart content', 'Chart period']) {
    const buttons = page.getByRole('group', { name, exact: true }).getByRole('button')
    const first = await buttons.nth(0).boundingBox()
    const second = await buttons.nth(1).boundingBox()
    expect(second!.x - (first!.x + first!.width)).toBeGreaterThanOrEqual(8)
  }
  const contentColor = await page
    .getByRole('button', { name: 'All feedback', exact: true })
    .evaluate((element) => getComputedStyle(element).backgroundColor)
  const periodColor = await page
    .getByRole('button', { name: 'Monthly', exact: true })
    .evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(contentColor).not.toBe(periodColor)
})
