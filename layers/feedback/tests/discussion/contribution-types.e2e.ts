import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { feedbackComment, feedbackPost } from '../../server/schema.ts'
import { createFeedbackPost } from '../fixtures.ts'

test.afterAll(closeDatabase)

async function fixture() {
  const author = await createMember()
  const member = await createMember()
  const post = await createFeedbackPost({ authorId: author.user.id })
  return {
    author,
    member,
    post,
    cleanup: async () => {
      await getDatabase().delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
      await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
      await member.cleanup()
      await author.cleanup()
    },
  }
}

test('one editable opinion stays separate from author Discussion, with keyboard navigation and direct links', async ({
  page,
  request,
}) => {
  const { author, member, post, cleanup } = await fixture()
  const base = `/api/feedback/posts/${post.publicId}/comments`
  const headers = (cookie: string) => ({ origin: process.env.BETTER_AUTH_URL!, cookie })
  try {
    expect(
      (
        await request.post(base, {
          headers: headers(author.cookieHeader),
          data: { body: 'Own opinion', type: 'context' },
        })
      ).status(),
    ).toBe(403)
    for (const type of [undefined, 'question', 'official', null]) {
      expect(
        (
          await request.post(base, {
            headers: headers(member.cookieHeader),
            data: { body: 'Invalid type', type },
          })
        ).status(),
      ).toBe(400)
    }
    const response = await request.post(base, {
      headers: headers(author.cookieHeader),
      data: { body: 'Author clarification', type: 'discussion' },
    })
    expect(response.status()).toBe(201)
    const discussion = await response.json()
    await page.context().addCookies([member.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.getByRole('button', { name: 'Opinions', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByText('Author clarification', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('radio', { name: 'Question', exact: true })).toHaveCount(0)
    await page.getByLabel('Your opinion', { exact: true }).fill('The same thing happened to me')
    await page.getByRole('button', { name: 'Submit opinion', exact: true }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await page.getByRole('radio', { name: 'Same experience', exact: true }).check()
    await page.getByRole('button', { name: 'Submit opinion', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Submit opinion', exact: true })).toHaveCount(0)
    await expect(page.locator('article.comment')).toContainText('The same thing happened to me')
    expect(
      (
        await request.post(base, {
          headers: headers(member.cookieHeader),
          data: { body: 'Second opinion', type: 'suggestion' },
        })
      ).status(),
    ).toBe(409)
    const [opinion] = await getDatabase()
      .select()
      .from(feedbackComment)
      .where(eq(feedbackComment.authorId, member.user.id))
    const opinionPath = `${base}/${opinion!.publicId}`
    const editOpinion = page.getByRole('button', { name: 'Edit opinion', exact: true })
    await editOpinion.click()
    const opinionBody = page.getByLabel('Edit opinion', { exact: true })
    await opinionBody.fill('An updated experience')
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText(
      'Opinions can be edited once every 10 minutes. Please wait before saving again.',
    )
    await expect(opinionBody).toHaveValue('An updated experience')
    const throttledEdit = await request.patch(opinionPath, {
      headers: headers(member.cookieHeader),
      data: { body: 'Too soon after posting' },
    })
    expect(throttledEdit.status()).toBe(429)
    const retryAfter = Number(throttledEdit.headers()['retry-after'])
    expect(retryAfter).toBeGreaterThan(0)
    expect(retryAfter).toBeLessThanOrEqual(600)
    await getDatabase()
      .update(feedbackComment)
      .set({ createdAt: new Date(Date.now() - 11 * 60 * 1000) })
      .where(eq(feedbackComment.id, opinion!.id))
    await page.getByRole('radio', { name: 'Different view', exact: true }).check()
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(page.locator('article.comment')).toContainText('An updated experience')
    await page.reload()
    await editOpinion.click()
    await opinionBody.fill('An updated experience after waiting')
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText(
      'Opinions can be edited once every 10 minutes. Please wait before saving again.',
    )
    await expect(opinionBody).toHaveValue('An updated experience after waiting')
    expect(
      (
        await request.patch(opinionPath, {
          headers: headers(member.cookieHeader),
          data: { body: 'Too soon after editing' },
        })
      ).status(),
    ).toBe(429)
    await getDatabase()
      .update(feedbackComment)
      .set({ editedAt: new Date(Date.now() - 11 * 60 * 1000) })
      .where(eq(feedbackComment.id, opinion!.id))
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(page.locator('article.comment')).toContainText(
      'An updated experience after waiting',
    )
    await expect(page.getByRole('group', { name: 'Filter opinions', exact: true })).toHaveCount(0)
    await expect(page.locator('article.comment')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Edit opinion', exact: true })).toBeVisible()
    const tab = page.getByRole('button', { name: 'Discussion', exact: true })
    await tab.focus()
    await tab.press('Enter')
    await expect(page.getByText('Author clarification', { exact: true })).toBeVisible()
    await expect(
      page.getByText('An updated experience after waiting', { exact: true }),
    ).toHaveCount(0)
    await page.getByLabel('Add a comment', { exact: true }).fill('Could you clarify this?')
    await page.getByRole('button', { name: 'Submit comment', exact: true }).click()
    await expect(page.getByText('Could you clarify this?', { exact: true })).toBeVisible()
    await page.goto(`/feedback/${post.publicId}?comment=${discussion.publicId}`)
    await expect(tab).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator(`#comment-${discussion.publicId}`)).toBeInViewport()
    await page.getByRole('button', { name: 'Opinions', exact: true }).click()
    await expect(page.getByText('Author clarification', { exact: true })).toHaveCount(0)
    await page.context().clearCookies()
    await page.context().addCookies([author.cookie])
    await page.reload()
    await expect(page.getByText('This is your feedback.', { exact: false })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Submit opinion', exact: true })).toHaveCount(0)
    await tab.click()
    await expect(page.getByLabel('Add a comment', { exact: true })).toBeVisible()
    await page.setViewportSize({ width: 375, height: 812 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  } finally {
    await cleanup()
  }
})

test('a confirmed opinion remains saved when the following feed refresh fails', async ({
  page,
}) => {
  const { member, post, cleanup } = await fixture()
  try {
    await page.context().addCookies([member.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await page.getByRole('radio', { name: 'Context or example', exact: true }).check()
    await page.getByLabel('Your opinion', { exact: true }).fill('Saved despite a failed refresh')
    await page.route(`**/api/feedback/posts/${post.publicId}/discussion*`, (route) =>
      route.fulfill({ status: 503, body: '{}' }),
    )
    await page.getByRole('button', { name: 'Submit opinion', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Submit opinion', exact: true })).toHaveCount(0)
    await expect(page.getByText('Saved despite a failed refresh', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Edit opinion', exact: true })).toBeVisible()
    expect(
      (
        await getDatabase()
          .select()
          .from(feedbackComment)
          .where(eq(feedbackComment.postId, post.id))
      ).length,
    ).toBe(1)
  } finally {
    await cleanup()
  }
})

test('all opinion types paginate chronologically while Discussion stays separate', async ({
  page,
}) => {
  const { member, post, cleanup } = await fixture()
  const contributors = await Promise.all(Array.from({ length: 22 }, () => createMember()))
  try {
    await getDatabase()
      .insert(feedbackComment)
      .values(
        contributors.map((contributor, index) => ({
          postId: post.id,
          authorId: contributor.user.id,
          type: (['same_experience', 'context', 'different_view', 'suggestion'] as const)[
            index % 4
          ]!,
          body: `Example ${index}`,
          createdAt: new Date(Date.UTC(2026, 0, 1, 10, index)),
        })),
      )
    await getDatabase().insert(feedbackComment).values({
      postId: post.id,
      authorId: member.user.id,
      type: 'discussion',
      body: 'A separate discussion',
    })
    await page.goto(`/feedback/${post.publicId}`)
    await expect(page.locator('article.comment')).toHaveCount(20)
    await page.getByRole('button', { name: 'Load more opinions', exact: true }).press('Enter')
    await expect(page.locator('article.comment')).toHaveCount(22)
    await expect(page.locator('article.comment').nth(20)).toBeFocused()
    for (let index = 0; index < 22; index++) {
      await expect(page.locator('article.comment').nth(index)).toContainText(`Example ${index}`)
    }
    await expect(page.getByRole('group', { name: 'Filter opinions', exact: true })).toHaveCount(0)
    await expect(page.getByText('A separate discussion', { exact: true })).toHaveCount(0)
    await page.reload()
    await expect(page.locator('article.comment')).toHaveCount(20)
    await page.getByRole('button', { name: 'Discussion', exact: true }).click()
    await expect(page.locator('article.comment')).toHaveCount(1)
    await expect(page.getByText('A separate discussion', { exact: true })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('button', { name: 'Opinions', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.locator('article.comment')).toHaveCount(20)
    await page.getByRole('button', { name: 'Load more opinions', exact: true }).press('Enter')
    await expect(page.locator('article.comment')).toHaveCount(22)
  } finally {
    await cleanup()
    for (const contributor of contributors) await contributor.cleanup()
  }
})

test('opinion drafts and pending saves survive loading more opinions', async ({ page }) => {
  const { member, post, cleanup } = await fixture()
  const contributors = await Promise.all(Array.from({ length: 41 }, () => createMember()))
  let release = () => {}
  try {
    await getDatabase()
      .insert(feedbackComment)
      .values(
        contributors.map((contributor, index) => ({
          postId: post.id,
          authorId: contributor.user.id,
          type: (['same_experience', 'context', 'different_view', 'suggestion'] as const)[
            index % 4
          ]!,
          body: `Existing perspective ${index}`,
          createdAt: new Date(Date.UTC(2026, 0, 1, 10, index)),
        })),
      )
    await page.context().addCookies([member.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    const body = page.getByLabel('Your opinion', { exact: true })
    await body.fill('My perspective remains while browsing')
    await page.getByRole('radio', { name: 'Context or example', exact: true }).check()
    await page.getByRole('button', { name: 'Load more opinions', exact: true }).click()
    await expect(page.locator('article.comment')).toHaveCount(40)
    await expect(body).toHaveValue('My perspective remains while browsing')
    await expect(page.getByRole('radio', { name: 'Context or example', exact: true })).toBeChecked()
    let started = () => {}
    const pending = new Promise<void>((resolve) => {
      started = resolve
    })
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(`**/api/feedback/posts/${post.publicId}/comments`, async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      started()
      await gate
      const response = await route.fetch()
      await route.fulfill({ response })
    })
    await page.getByRole('button', { name: 'Submit opinion', exact: true }).click()
    await pending
    await page.getByRole('button', { name: 'Load more opinions', exact: true }).press('Enter')
    await expect(page.locator('article.comment')).toHaveCount(41)
    await expect(body).toHaveValue('My perspective remains while browsing')
    release()
    await expect(page.getByRole('button', { name: 'Submit opinion', exact: true })).toHaveCount(0)
    await expect(
      page.getByText('My perspective remains while browsing', { exact: true }),
    ).toBeVisible()
  } finally {
    release()
    await cleanup()
    for (const contributor of contributors) await contributor.cleanup()
  }
})

test('a confirmed Discussion comment remains visible when both follow-up reads fail', async ({
  page,
}) => {
  const { author, post, cleanup } = await fixture()
  try {
    await page.context().addCookies([author.cookie])
    await page.goto(`/feedback/${post.publicId}?contribution=discussion`)
    await page.getByLabel('Add a comment', { exact: true }).fill('Saved Discussion clarification')
    await page.route(`**/api/feedback/posts/${post.publicId}/discussion*`, (route) =>
      route.fulfill({ status: 503, body: '{}' }),
    )
    await page.route(`**/api/feedback/posts/${post.publicId}/comments/*`, (route) =>
      route.fulfill({ status: 503, body: '{}' }),
    )
    await page.getByRole('button', { name: 'Submit comment', exact: true }).click()
    await expect(page.getByText('Saved Discussion clarification', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Edit comment', exact: true })).toBeVisible()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByLabel('Add a comment', { exact: true })).toHaveValue('')
  } finally {
    await cleanup()
  }
})

test('a linked Discussion comment scrolls into view after its delayed feed settles', async ({
  page,
}) => {
  const { member, post, cleanup } = await fixture()
  let release = () => {}
  try {
    const comments = await getDatabase()
      .insert(feedbackComment)
      .values(
        Array.from({ length: 20 }, (_, index) => ({
          postId: post.id,
          authorId: member.user.id,
          body: `Discussion entry ${index}. ${'More details about the experience. '.repeat(12)}`,
          type: 'discussion' as const,
          createdAt: new Date(Date.UTC(2026, 0, 1, 10, index)),
        })),
      )
      .returning()
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let started = () => {}
    const pending = new Promise<void>((resolve) => {
      started = resolve
    })
    await page.route(
      `**/api/feedback/posts/${post.publicId}/discussion?type=discussion`,
      async (route) => {
        started()
        await gate
        await route.continue()
      },
    )
    const linked = comments.at(-1)!
    await page.goto(`/feedback/${post.publicId}?comment=${linked.publicId}`)
    await pending
    release()
    await expect(page.locator('article.comment')).toHaveCount(20)
    await expect(page.locator(`#comment-${linked.publicId}`)).toBeInViewport()
  } finally {
    release()
    await cleanup()
  }
})

test('keyboard Opinions and Discussion navigation restores the selected view from history', async ({
  page,
}) => {
  const { author, member, post, cleanup } = await fixture()
  try {
    await getDatabase()
      .insert(feedbackComment)
      .values([
        {
          postId: post.id,
          authorId: member.user.id,
          type: 'context',
          body: 'An opinion with supporting context.',
        },
        {
          postId: post.id,
          authorId: author.user.id,
          type: 'discussion',
          body: 'A separate author clarification.',
        },
      ])
    await page.goto(`/feedback/${post.publicId}`)
    const opinions = page.getByRole('button', { name: 'Opinions', exact: true })
    const discussion = page.getByRole('button', { name: 'Discussion', exact: true })
    await expect(opinions).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByText('An opinion with supporting context.', { exact: true }),
    ).toBeVisible()
    await discussion.focus()
    await discussion.press('Enter')
    await expect(discussion).toHaveAttribute('aria-pressed', 'true')
    await expect(discussion).toBeFocused()
    await expect(opinions).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByText('A separate author clarification.', { exact: true })).toBeVisible()
    await expect(
      page.getByText('An opinion with supporting context.', { exact: true }),
    ).toHaveCount(0)
    await page.goBack()
    await expect(opinions).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByText('An opinion with supporting context.', { exact: true }),
    ).toBeVisible()
    await page.goForward()
    await expect(discussion).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('A separate author clarification.', { exact: true })).toBeVisible()
    await opinions.focus()
    await opinions.press('Space')
    await expect(opinions).toBeFocused()
    await expect(opinions).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByText('An opinion with supporting context.', { exact: true }),
    ).toBeVisible()
  } finally {
    await cleanup()
  }
})
