import { expect, test } from '@playwright/test'
import { eq, inArray } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { feedbackTag, feedbackPost, feedbackPostTag } from '../../server/schema.ts'
import { createTag, createFeedbackPost } from '../fixtures.ts'

test.afterAll(closeDatabase)

test('review queue pagination uses applied filters and browser history restores each queue', async ({
  page,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const administrator = await createMember({ roles: ['administrator'] })
  const tagA = await createTag({ name: 'Queue combat' })
  const tagB = await createTag({ name: 'Queue movement' })
  const database = getDatabase()
  try {
    const posts = await database
      .insert(feedbackPost)
      .values(
        Array.from({ length: 21 }, (_, index) => ({
          authorId: manager.user.id,
          title: `Combat queue item ${index + 1}`,
          description: 'Queue regression fixture',
          createdAt: new Date(Date.UTC(2020, 0, index + 1)),
        })),
      )
      .returning()
    await database
      .insert(feedbackPostTag)
      .values(posts.map((post) => ({ postId: post.id, tagId: tagA.id })))
    const other = await createFeedbackPost({
      authorId: manager.user.id,
      title: 'Movement queue item',
      createdAt: new Date('2020-02-01'),
    })
    await database.insert(feedbackPostTag).values({ postId: other.id, tagId: tagB.id })
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/review?tags=${encodeURIComponent(tagA.name)}&status=new`)
    const cards = page.locator('ol.feedback-list > li')
    await expect(cards).toHaveCount(20)
    await expect(cards.first()).toContainText('Combat queue item 1')
    await page.locator('summary[aria-label^="Tags:"]').click()
    await page.getByLabel(tagA.name, { exact: true }).uncheck()
    await page.getByLabel(tagB.name, { exact: true }).check()
    const moreItems = page.getByRole('button', { name: 'Load more review items', exact: true })
    await moreItems.focus()
    await moreItems.press('Enter')
    await expect(cards).toHaveCount(21)
    await expect(cards.nth(20)).toBeFocused()
    await expect(cards.last()).toContainText('Combat queue item 21')
    await expect(page.getByRole('link', { name: 'Movement queue item', exact: true })).toHaveCount(
      0,
    )
    expect(new URL(page.url()).searchParams.get('tags')).toBe(tagA.name)
    await page.getByRole('button', { name: 'Apply queue filters', exact: true }).click()
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Movement queue item')
    expect(new URL(page.url()).searchParams.getAll('tags')).toEqual([tagB.name.toLowerCase()])
    await page.goBack()
    await expect(page.getByLabel(tagA.name, { exact: true })).toBeChecked()
    await expect(page.getByLabel(tagB.name, { exact: true })).not.toBeChecked()
    await expect(cards).toHaveCount(20)
    await expect(cards.first()).toContainText('Combat queue item 1')
    await page.goForward()
    await expect(page.getByLabel(tagB.name, { exact: true })).toBeChecked()
    await expect(page.getByLabel(tagA.name, { exact: true })).not.toBeChecked()
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Movement queue item')
    await page.locator('summary[aria-label^="Tags:"]').click()
    await page.getByLabel(tagA.name, { exact: true }).check()
    await page.getByRole('button', { name: 'Apply queue filters', exact: true }).click()
    await expect(cards).toHaveCount(20)
    expect(new URL(page.url()).searchParams.getAll('tags')).toEqual([
      `${tagB.name.toLowerCase()},${tagA.name.toLowerCase()}`,
    ])
    await moreItems.click()
    await expect(cards).toHaveCount(22)
    await expect(cards.last()).toContainText('Movement queue item')
    await page.reload()
    await expect(cards).toHaveCount(20)
    await page.locator('summary[aria-label^="Tags:"]').click()
    await expect(page.getByLabel(tagA.name, { exact: true })).toBeChecked()
    await expect(page.getByLabel(tagB.name, { exact: true })).toBeChecked()
    await page.context().clearCookies()
    await page.context().addCookies([administrator.cookie])
    await page.reload()
    await expect(page.getByRole('alert')).toContainText('Only community managers')
    await expect(cards).toHaveCount(0)
  } finally {
    await database.delete(feedbackPost).where(eq(feedbackPost.authorId, manager.user.id))
    await database.delete(feedbackTag).where(inArray(feedbackTag.id, [tagA.id, tagB.id]))
    await manager.cleanup()
    await administrator.cleanup()
  }
})

test('review queue reports a missing tag catalog and can retry it independently', async ({
  page,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const tag = await createTag({ name: 'Recoverable tag' })
  try {
    await page.context().addCookies([manager.cookie])
    await page.route('**/api/feedback/tags', (route) => route.fulfill({ status: 503, json: {} }))
    await page.goto('/feedback/review')
    await expect(page.getByRole('alert').filter({ hasText: 'Unable to load tags.' })).toBeVisible()
    await page.locator('summary[aria-label^="Tags:"]').click()
    await expect(page.getByText('No options available.', { exact: true })).toBeVisible()
    await page.locator('summary[aria-label^="Tags:"]').press('Escape')
    await page.unroute('**/api/feedback/tags')
    await page.getByRole('button', { name: 'Retry tags', exact: true }).click()
    await page.locator('summary[aria-label^="Tags:"]').click()
    await expect(page.getByRole('checkbox', { name: tag.name, exact: true })).toBeEnabled()
    await page.getByRole('checkbox', { name: tag.name, exact: true }).check()
  } finally {
    await getDatabase().delete(feedbackTag).where(eq(feedbackTag.id, tag.id))
    await manager.cleanup()
  }
})

test('list APIs validate query fields before authorization and accept only comma-separated tag names', async ({
  request,
}) => {
  const first = '00000000-0000-4000-8000-000000000001'
  const endpoints = [
    '/api/feedback/posts',
    '/api/feedback/review',
    '/api/feedback/notifications',
    '/api/feedback/posts/examplePost1/comments',
    '/api/feedback/posts/examplePost1/discussion',
  ]
  for (const endpoint of endpoints) {
    for (const query of ['limit=0', 'limit=1&limit=2', 'unexpected=true', 'cursor=invalid']) {
      const response = await request.get(`${endpoint}?${query}`)
      expect(response.status(), `${endpoint}?${query}`).toBe(400)
    }
  }
  for (const endpoint of ['/api/feedback/posts', '/api/feedback/review']) {
    for (const query of [
      `tagId=${first}`,
      'tags=Gameplay&tags=Combat',
      'tags=Gameplay,',
      `tags=Gameplay,${'x'.repeat(41)}`,
      'tags=',
      `tagIds=${first}`,
    ]) {
      expect((await request.get(`${endpoint}?${query}`)).status(), query).toBe(400)
    }
  }
  for (const tags of ['Gameplay', 'Gameplay,Combat']) {
    expect((await request.get(`/api/feedback/posts?tags=${tags}`)).status()).toBe(200)
    expect((await request.get(`/api/feedback/review?tags=${tags}`)).status()).toBe(401)
  }
})
