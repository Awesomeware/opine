import { storyUrl } from '../test-input'
import { expect, test } from '@playwright/test'

test('dashboard emits subject and search filters and preserves keyboard focus', async ({
  page,
}) => {
  const filters = { days: 30, period: 'week', page: 1 }
  const subjects = [
    { type: 'class', key: 'class alpha', name: 'Class Alpha', posts: 1, bugs: 1 },
    { type: 'ability', key: 'ability beta', name: 'Ability Beta', posts: 1, bugs: 0 },
  ]
  await page.goto(storyUrl('feedback-dashboard--default', { filters, data: { subjects } }))
  const subject = page.getByRole('button', { name: /^Class Alpha, class,/ })
  const emittedFilters = page.getByTestId('filters')
  await subject.focus()
  await subject.press('Enter')
  await expect(subject).toBeFocused()
  await expect(subject).toHaveAttribute('aria-pressed', 'true')
  const expectedSubject = {
    ...filters,
    subjectType: 'class',
    subject: 'class alpha',
  }
  await expect
    .poll(async () => JSON.parse((await emittedFilters.textContent())!))
    .toEqual(expectedSubject)
  await page.getByRole('searchbox', { name: 'Search feedback' }).fill('  observation  ')
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
  const expectedSearch = { ...expectedSubject, q: 'observation' }
  await expect
    .poll(async () => JSON.parse((await emittedFilters.textContent())!))
    .toEqual(expectedSearch)
  await expect(page.getByRole('button', { name: 'Remove class: Class Alpha' })).toBeVisible()
})

test('chart buckets emit the selected period and clear it when changing period size', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--default&viewMode=story')
  const bar = page.getByRole('group', { name: 'Bug reports by period' }).getByRole('button').first()
  await bar.focus()
  await page.keyboard.press('Enter')
  await expect(bar).toBeFocused()
  await expect(page.getByLabel('Feedback type')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Remove selected period' })).toBeVisible()
  await page.getByRole('button', { name: 'Monthly', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove selected period' })).toHaveCount(0)
})

test('dashboard empty and failed loads explain their state', async ({ page }) => {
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
  const subjects = [
    { type: 'ability', key: 'ability beta', name: 'Ability Beta', posts: 1, bugs: 0 },
  ]
  await page.goto(storyUrl('feedback-dashboard--default', { data: { subjects } }))
  await expect(page.getByRole('heading', { name: 'Statistics' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Abilities', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Ability Beta, ability,/ })).toBeVisible()
})

test('dashboard restores focus after asynchronous filter replacement', async ({ page }) => {
  const filters = { days: 30, period: 'week', page: 1 }
  const subjects = [{ type: 'class', key: 'class alpha', name: 'Class Alpha', posts: 1, bugs: 1 }]
  const results = { total: 2, page: 1, pageSize: 1 }
  await page.goto(
    storyUrl('feedback-dashboard--loading-interaction', { filters, data: { subjects, results } }),
  )
  const monthly = page.getByRole('button', { name: 'Monthly', exact: true })
  await monthly.focus()
  await page.keyboard.press('Enter')
  await expect(monthly).toHaveAttribute('aria-pressed', 'true')
  await expect(monthly).toBeFocused()
  const subject = page.getByRole('button', { name: /^Class Alpha, class,/ })
  await subject.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'matching posts' })).toHaveText(
    '2 matching posts',
  )
  await expect(subject).toBeFocused()
  const removeSubject = page.getByRole('button', { name: 'Remove class: Class Alpha' })
  await removeSubject.focus()
  await removeSubject.press('Enter')
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeFocused()
  await expect(removeSubject).toHaveCount(0)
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
  await expect(page.getByLabel('Feedback type')).toHaveValue('')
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

test('shared controls precede the chart, separate buttons and retain invalid custom dates', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--default&viewMode=story')
  const form = page.getByRole('form', { name: 'Statistics filters' })
  const chart = page.getByRole('group', { name: 'Bug reports by period' })
  const formBox = await form.boundingBox()
  const chartBox = await chart.boundingBox()
  expect(formBox!.y + formBox!.height).toBeLessThan(chartBox!.y)
  for (const name of ['Chart content', 'Chart period']) {
    const buttons = page.getByRole('group', { name, exact: true }).getByRole('button')
    const first = await buttons.nth(0).boundingBox()
    const second = await buttons.nth(1).boundingBox()
    expect(second!.x - (first!.x + first!.width)).toBeGreaterThanOrEqual(8)
  }
  await page.getByLabel('Date range', { exact: true }).selectOption('custom')
  await page.getByLabel('From', { exact: true }).fill('2026-03-02')
  await page.getByLabel('To', { exact: true }).fill('2026-03-01')
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('alert')).toBeFocused()
  await expect(page.getByLabel('From', { exact: true })).toHaveValue('2026-03-02')
  await page.getByLabel('To', { exact: true }).fill('2026-03-03')
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect
    .poll(async () => JSON.parse((await page.getByTestId('filters').textContent())!))
    .toMatchObject({ from: '2026-03-02', to: '2026-03-03' })
})

test('results period can be selected without a chart click and labels its bug subset', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--default&viewMode=story')
  const period = page.getByLabel('Results period', { exact: true })
  await period.selectOption({ index: 1 })
  await expect(page.getByRole('button', { name: 'Remove selected period' })).toContainText(
    'Bug reports',
  )
  await expect(page.getByLabel('Feedback type')).toHaveValue('')
  await period.selectOption('')
  await expect(page.getByRole('button', { name: 'Remove selected period' })).toHaveCount(0)
})

test('clearing unchanged applied filters also discards drafts and validation errors', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-dashboard--empty&viewMode=story')
  const clear = page.getByRole('button', { name: 'Clear filters', exact: true })
  await clear.click()
  await page.getByRole('searchbox', { name: 'Search feedback' }).fill('Unapplied draft')
  await page.getByLabel('Date range', { exact: true }).selectOption('custom')
  await page.getByLabel('From', { exact: true }).fill('2026-03-02')
  await page.getByLabel('To', { exact: true }).fill('2026-03-01')
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await clear.click()
  await expect(page.getByRole('searchbox', { name: 'Search feedback' })).toHaveValue('')
  await expect(page.getByLabel('Date range', { exact: true })).toHaveValue('30')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
