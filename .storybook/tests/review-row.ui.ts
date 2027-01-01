import { storyUrl } from '../test-input'
import { expect, test } from '@playwright/test'

test('review rows explain new member comments and preserve response navigation', async ({
  page,
}) => {
  const post = {
    publicId: 'reviewPost1',
    latestResponsePublicId: 'reviewReply1',
    commentsSinceResponse: 3,
  }
  await page.goto(storyUrl('feedback-reviewrow--default', { post }))
  const row = page.getByRole('listitem')
  await expect(row).toContainText('3 new member comments')
  await expect(row).toContainText('since the latest official response')
  await expect(row.getByRole('link', { name: 'Official response' })).toHaveAttribute(
    'href',
    '/feedback/reviewPost1?response=reviewReply1',
  )
  await page.goto(
    storyUrl('feedback-reviewrow--no-response', {
      post: { latestResponsePublicId: null, commentsSinceResponse: null },
    }),
  )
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
