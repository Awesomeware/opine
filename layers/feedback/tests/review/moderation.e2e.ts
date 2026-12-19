import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { feedbackComment, feedbackPost } from '../../server/schema.ts'
import { createFeedbackPost } from '../fixtures.ts'

test.afterAll(closeDatabase)

test('moderators delete and timeout without confirmation, then inspect and reverse restrictions', async ({
  page,
}) => {
  const author = await createMember({ name: 'Moderation proposal author' })
  const member = await createMember({ name: 'Moderated participant' })
  const manager = await createMember({ name: 'Moderation reviewer', roles: ['community-manager'] })
  const post = await createFeedbackPost({
    authorId: author.user.id,
    title: 'Moderation journey proposal',
  })
  const [opinion] = await getDatabase()
    .insert(feedbackComment)
    .values({
      postId: post.id,
      authorId: member.user.id,
      type: 'context',
      body: 'Opinion retained after moderator deletion.',
    })
    .returning()
  const [discussion] = await getDatabase()
    .insert(feedbackComment)
    .values({
      postId: post.id,
      authorId: member.user.id,
      type: 'discussion',
      body: 'Discussion available for moderation.',
    })
    .returning()
  try {
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/${post.publicId}?comment=${opinion!.publicId}`)
    const opinionCard = page.locator(`#comment-${opinion!.publicId}`)
    await expect(
      opinionCard.getByRole('button', { name: 'Moderate Moderated participant' }),
    ).toBeVisible()
    await opinionCard
      .getByRole('link', { name: 'Opinion link', exact: true })
      .click({ button: 'right' })
    await expect(page.getByRole('menu')).toHaveCount(0)
    const discussionReads = `**/api/feedback/posts/${post.publicId}/discussion?**`
    const linkedRead = `**/api/feedback/posts/${post.publicId}/comments/${opinion!.publicId}`
    await page.route(discussionReads, (route) => route.fulfill({ status: 503, json: {} }))
    await page.route(linkedRead, (route) => route.fulfill({ status: 503, json: {} }))
    await opinionCard.click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Delete contribution', exact: true }).click()
    await expect(opinionCard).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const [retained] = await getDatabase()
      .select()
      .from(feedbackComment)
      .where(eq(feedbackComment.id, opinion!.id))
    expect(retained?.body).toBe('Opinion retained after moderator deletion.')
    expect(retained?.archivedAt).not.toBeNull()
    await expect(
      page.getByText('Unable to load comments. Please retry.', { exact: false }),
    ).toBeVisible()
    await expect(
      page.getByText('Opinion retained after moderator deletion.', { exact: true }),
    ).toHaveCount(0)
    await page.unroute(discussionReads)
    await page.unroute(linkedRead)

    await page.getByRole('button', { name: 'Discussion', exact: true }).click()
    const discussionCard = page.locator(`#comment-${discussion!.publicId}`)
    await discussionCard.getByRole('button', { name: 'Moderate Moderated participant' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(
      page.getByRole('menuitem', { name: 'Timeout for 7 days', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('menuitem', { name: 'Add private note / options', exact: true }),
    ).toBeFocused()
    for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowDown')
    await expect(
      page.getByRole('menuitem', { name: 'Timeout for 7 days', exact: true }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(discussionCard).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('link', { name: 'Moderation', exact: true }).click()
    const userRow = page
      .getByRole('listitem')
      .filter({ hasText: member.user.id })
      .filter({ has: page.getByRole('button', { name: 'Moderate Moderated participant' }) })
    await expect(userRow).toContainText('Timed out until')
    await userRow.click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Remove timeout', exact: true }).click()
    await expect(userRow).not.toContainText('Timed out until')

    await expect(page.getByRole('heading', { name: 'Inspect retained content' })).toHaveCount(0)
    await page.getByRole('checkbox', { name: 'Show deleted', exact: true }).check()
    await page.getByRole('button', { name: post.title, exact: true }).click()
    await expect(
      page.getByText('Opinion retained after moderator deletion.', { exact: true }),
    ).toBeVisible()
    await page.getByRole('checkbox', { name: 'Show deleted', exact: true }).uncheck()
    await expect(
      page.getByText('Opinion retained after moderator deletion.', { exact: true }),
    ).toHaveCount(0)
  } finally {
    await getDatabase().delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await manager.cleanup()
    await member.cleanup()
    await author.cleanup()
  }
})

test('permanent ban requires confirmation with optional hide-all and staff cannot be restricted', async ({
  page,
}) => {
  const author = await createMember()
  const member = await createMember({ name: 'Ban confirmation participant' })
  const manager = await createMember({ name: 'Protected moderator', roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: author.user.id })
  const ownPost = await createFeedbackPost({
    authorId: member.user.id,
    title: 'Retained banned author proposal',
  })
  const comments = await getDatabase()
    .insert(feedbackComment)
    .values([
      {
        postId: post.id,
        authorId: member.user.id,
        type: 'context',
        body: 'Hide-all example opinion.',
      },
      {
        postId: post.id,
        authorId: manager.user.id,
        type: 'context',
        body: 'Staff contribution remains moderatable.',
      },
    ])
    .returning()
  try {
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await page.getByRole('button', { name: 'Moderate Protected moderator' }).click()
    await expect(
      page.getByRole('menuitem', { name: 'Staff accounts cannot be restricted' }),
    ).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Permanently ban…', exact: true })).toHaveCount(
      0,
    )
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Moderate Ban confirmation participant' }).click()
    await page.getByRole('menuitem', { name: 'Permanently ban…', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const hideAll = dialog.getByRole('checkbox', {
      name: 'Also hide all user contributions on Opine',
      exact: true,
    })
    await expect(hideAll).not.toBeChecked()
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(dialog).not.toBeVisible()
    await page.getByRole('button', { name: 'Moderate Ban confirmation participant' }).click()
    await page.getByRole('menuitem', { name: 'Permanently ban…', exact: true }).click()
    await hideAll.check()
    await dialog
      .getByLabel('Private moderator note (optional)')
      .fill('Repeated disruptive contributions in this test.')
    await dialog.getByRole('button', { name: 'Confirm permanent ban', exact: true }).click()
    await expect(page.locator(`#comment-${comments[0]!.publicId}`)).toHaveCount(0)
    await expect(page.locator(`#comment-${comments[1]!.publicId}`)).toBeVisible()
    const [retained] = await getDatabase()
      .select()
      .from(feedbackPost)
      .where(eq(feedbackPost.id, ownPost.id))
    expect(retained?.archivedAt).not.toBeNull()
    await page.getByRole('link', { name: 'Moderation', exact: true }).click()
    await expect(
      page.getByText('Private note: Repeated disruptive contributions in this test.').first(),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Moderate Ban confirmation participant' }).click()
    await page.getByRole('menuitem', { name: 'Unban user', exact: true }).click()
    await expect(page.getByText('Permanently banned', { exact: true })).toHaveCount(0)
    await page.goto(`/feedback/${ownPost.publicId}`)
    await expect(page.getByRole('heading', { name: 'Feedback not found' })).toBeVisible()
  } finally {
    await getDatabase().delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, ownPost.id))
    await manager.cleanup()
    await member.cleanup()
    await author.cleanup()
  }
})

test('temporary restriction expires locally and refreshes when the window regains focus', async ({
  page,
}) => {
  const member = await createMember({ name: 'Expiry participant' })
  let restriction: { kind: 'timeout' | 'ban'; expiresAt: string | null } | null = {
    kind: 'timeout',
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  }
  try {
    await page.clock.install()
    await page.context().addCookies([member.cookie])
    await page.route('**/api/feedback/participation', (route) =>
      route.fulfill({ json: { restriction } }),
    )
    await page.goto('/feedback/new')
    await expect(page.getByText(/Your account is timed out until/)).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveCount(0)
    restriction = null
    await page.clock.fastForward(61_000)
    await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toBeVisible()
    restriction = { kind: 'ban', expiresAt: null }
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByText(/Your account is banned from contributing/)).toBeVisible()
    restriction = null
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toBeVisible()
  } finally {
    await member.cleanup()
  }
})

test('lost moderation responses require reading current status and history before another action', async ({
  page,
}) => {
  const author = await createMember()
  const member = await createMember({ name: 'Uncertain outcome participant' })
  const manager = await createMember({ roles: ['community-manager'] })
  const post = await createFeedbackPost({ authorId: author.user.id })
  await getDatabase().insert(feedbackComment).values({
    postId: post.id,
    authorId: member.user.id,
    type: 'context',
    body: 'Moderation recovery example.',
  })
  let writes = 0
  try {
    await page.context().addCookies([manager.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    const trigger = page.getByRole('button', { name: 'Moderate Uncertain outcome participant' })
    await trigger.click()
    await page.getByRole('menuitem', { name: 'Add private note / options', exact: true }).click()
    const options = page.getByRole('region', { name: 'Moderate Uncertain outcome participant' })
    await options
      .getByLabel('Private moderator note (optional)')
      .fill('Preserve this private note during recovery.')
    await expect(options.getByLabel('Timeout days')).toHaveValue('')
    await options.getByRole('button', { name: 'Close options', exact: true }).click()
    await page.route('**/api/feedback/moderation/actions', async (route) => {
      writes++
      await route.fetch()
      await route.abort('failed')
    })
    await trigger.click()
    await page.getByRole('menuitem', { name: 'Timeout for 3 days', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Reload status and recent history', exact: true }),
    ).toBeVisible()
    expect(writes).toBe(1)
    await trigger.click()
    await expect(
      page.getByRole('menuitem', { name: 'Timeout for 3 days', exact: true }),
    ).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Escape')
    await page
      .getByRole('button', { name: 'Reload status and recent history', exact: true })
      .click()
    await expect(page.getByRole('region', { name: 'Recovered moderation history' })).toContainText(
      'timeout',
    )
    expect(writes).toBe(1)
    await trigger.click()
    await page.getByRole('menuitem', { name: 'Add private note / options', exact: true }).click()
    await expect(options.getByLabel('Private moderator note (optional)')).toHaveValue(
      'Preserve this private note during recovery.',
    )
  } finally {
    await getDatabase().delete(feedbackComment).where(eq(feedbackComment.postId, post.id))
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.id, post.id))
    await manager.cleanup()
    await member.cleanup()
    await author.cleanup()
  }
})
