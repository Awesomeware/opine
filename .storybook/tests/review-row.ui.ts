import { expect, test } from '@playwright/test'

test('review rows explain new member comments and preserve response navigation', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-reviewrow--default&viewMode=story')
  const row = page.getByRole('listitem')
  await expect(row).toContainText('3 new member comments')
  await expect(row).toContainText('since the latest official response')
  await expect(row.getByRole('link', { name: 'Official response' })).toHaveAttribute(
    'href',
    '/feedback/grouping1234?response=response1234',
  )
  await page.goto('/iframe.html?id=feedback-reviewrow--no-response&viewMode=story')
  await expect(page.getByRole('listitem')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Official response' })).toHaveCount(0)
  await expect(page.getByText(/new member comments/)).toHaveCount(0)
})

test('reaching the selection limit still permits row review actions', async ({ page }) => {
  await page.goto('/iframe.html?id=feedback-reviewrow--selection-limit&viewMode=story')
  await expect(page.getByRole('checkbox')).toBeDisabled()
  await page.getByRole('button', { name: /^Actions for/ }).click()
  await expect(page.getByRole('menuitem', { name: 'Mark needs action' })).toBeEnabled()
  await expect(page.getByRole('menuitem', { name: 'Clear review state' })).toBeDisabled()
})
