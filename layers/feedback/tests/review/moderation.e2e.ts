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
    const discussionReads = (url: URL) =>
      url.pathname === `/api/feedback/posts/${post.publicId}/discussion`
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
      .getByRole('row')
      .filter({ hasText: member.user.id })
      .filter({ has: page.getByRole('button', { name: 'Moderate Moderated participant' }) })
    await expect(userRow).toContainText('Timed out')
    const overviewReads = '**/api/feedback/moderation/overview?**'
    await page.route(overviewReads, (route) => route.fulfill({ status: 503, json: {} }))
    await userRow.getByText(member.user.name, { exact: true }).click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Remove timeout', exact: true }).click()
    await expect(userRow).not.toContainText('Timed out')
    await expect(userRow).toContainText('Unrestricted')
    await expect(
      page.getByRole('status').filter({ hasText: 'Action saved for Moderated participant' }),
    ).toBeVisible()
    await expect(page.getByRole('alert')).toContainText(
      'Action saved, but this view could not refresh',
    )
    await page.unroute(overviewReads)

    await page.getByRole('tab', { name: 'Users', exact: true }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Feedback', exact: true })).toBeFocused()
    await expect(page).toHaveURL(/tab=feedback/)
    await expect(page.getByRole('tabpanel')).toHaveCount(1)
    await expect(page.getByRole('region', { name: 'Moderated users' })).toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Search feedback' }).fill(post.title)
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Inspect retained content' })).toHaveCount(0)
    await page.getByRole('checkbox', { name: 'Show deleted', exact: true }).check()
    await page
      .getByRole('row')
      .filter({ hasText: post.title })
      .getByRole('button', { name: 'Inspect', exact: true })
      .click()
    await expect(
      page.getByText('Opinion retained after moderator deletion.', { exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Close inspection', exact: true }).click()
    await expect(
      page
        .getByRole('row')
        .filter({ hasText: post.title })
        .getByRole('button', { name: 'Inspect', exact: true }),
    ).toBeFocused()
    await page
      .getByRole('row')
      .filter({ hasText: post.title })
      .getByRole('button', { name: 'Inspect', exact: true })
      .click()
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
    await page.getByRole('button', { name: /actions for Ban confirmation participant/ }).click()
    await expect(page.getByRole('tab', { name: 'Event log', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await page
      .locator('summary')
      .filter({ hasText: /^Note$/ })
      .first()
      .click()
    await expect(
      page.getByText('Private note: Repeated disruptive contributions in this test.').first(),
    ).toBeVisible()
    await page.getByRole('tab', { name: 'Feedback', exact: true }).click()
    const feedbackTable = page.getByRole('region', { name: 'Moderated feedback' })
    await expect(feedbackTable).toBeVisible()
    await expect(feedbackTable.getByText('Unavailable feedback', { exact: true })).toHaveCount(0)
    await expect(feedbackTable.getByRole('row').filter({ hasText: ownPost.title })).toHaveCount(0)
    await page.getByRole('checkbox', { name: 'Show deleted', exact: true }).check()
    await expect(feedbackTable.getByRole('row').filter({ hasText: ownPost.title })).toContainText(
      'Deleted',
    )
    await page.getByRole('checkbox', { name: 'Show deleted', exact: true }).uncheck()
    await expect(feedbackTable).toBeVisible()
    await expect(feedbackTable.getByRole('row').filter({ hasText: ownPost.title })).toHaveCount(0)
    await expect(feedbackTable.getByText('Unavailable feedback', { exact: true })).toHaveCount(0)
    await page.getByRole('tab', { name: 'Users', exact: true }).click()
    await page.getByRole('button', { name: 'Moderate Ban confirmation participant' }).click()
    await page.getByRole('menuitem', { name: 'Unban user', exact: true }).click()
    await expect(page.getByRole('row').filter({ hasText: member.user.id })).toContainText(
      'Unrestricted',
    )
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

test('workspace tabs request server filters, sort counts and replace paginated event rows', async ({
  page,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const queries: URL[] = []
  let releaseLate = () => {}
  let delayEvents = false
  let releaseSort = () => {}
  let delaySort = false
  const sortResponse = new Promise<void>((resolve) => {
    releaseSort = resolve
  })
  let lateStarted = () => {}
  const lateRequest = new Promise<void>((resolve) => {
    lateStarted = resolve
  })
  const lateResponse = new Promise<void>((resolve) => {
    releaseLate = resolve
  })
  const user = {
    userId: manager.user.id,
    name: 'Searchable moderator',
    protected: true,
    version: 0,
    restriction: null,
    totalActions: 28,
    timeoutCount: 3,
    banCount: 1,
  }
  const event = (id: string) => ({
    id,
    createdAt: '2026-12-19T10:00:00Z',
    eventType: 'user.timed_out',
    actor: { id: manager.user.id, name: 'Reviewer' },
    target: { id: manager.user.id, name: `Event ${id}` },
    post: null,
    details: {},
  })
  const nextCursor = Buffer.from(
    JSON.stringify({
      id: '00000000-0000-4000-8000-000000000001',
      createdAt: '2026-12-19T10:00:00.000Z',
    }),
  ).toString('base64url')
  try {
    await page.context().addCookies([manager.cookie])
    await page.route('**/api/feedback/moderation/overview?**', async (route) => {
      const url = new URL(route.request().url())
      queries.push(url)
      if (delaySort) await sortResponse
      return route.fulfill({
        json: {
          totalActions: 28,
          users: [user],
          feedback: [
            {
              postId: '00000000-0000-4000-8000-000000000001',
              title: null,
              publicId: null,
              archived: false,
              count: 2,
            },
          ],
          nextUserOffset: null,
          nextFeedbackOffset: null,
        },
      })
    })
    await page.route('**/api/feedback/moderation/events?**', async (route) => {
      const url = new URL(route.request().url())
      queries.push(url)
      if (delayEvents) {
        lateStarted()
        await lateResponse
      }
      await route.fulfill({
        json: {
          items: [
            event(
              url.searchParams.has('cursor') && url.searchParams.get('direction') !== 'previous'
                ? 'second-page'
                : 'first-page',
            ),
          ],
          nextCursor:
            url.searchParams.has('cursor') && url.searchParams.get('direction') !== 'previous'
              ? null
              : nextCursor,
          previousCursor:
            url.searchParams.has('cursor') && url.searchParams.get('direction') !== 'previous'
              ? nextCursor
              : null,
        },
      })
    })
    await page.goto('/feedback/moderation')
    await expect(page.getByRole('tab', { name: 'Users', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(page.getByRole('row', { name: /Searchable moderator/ })).toBeVisible()
    expect(queries.some((url) => url.pathname.endsWith('/events'))).toBe(false)
    await page.getByRole('searchbox', { name: 'Search users' }).fill('Searchable')
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect.poll(() => queries.at(-1)?.searchParams.get('userQuery')).toBe('Searchable')
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('none')
    await expect.poll(() => queries.at(-1)?.searchParams.get('restriction')).toBe('none')
    await page.getByRole('button', { name: 'Timeouts', exact: true }).click()
    await expect.poll(() => queries.at(-1)?.searchParams.get('userSort')).toBe('timeouts')
    await expect(page.getByRole('button', { name: 'Timeouts', exact: true })).toBeFocused()
    await expect(page.getByRole('columnheader', { name: /Timeouts/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    delaySort = true
    await page.getByRole('button', { name: 'Bans', exact: true }).click()
    await expect.poll(() => queries.at(-1)?.searchParams.get('userSort')).toBe('bans')
    await page.getByRole('searchbox', { name: 'Search users' }).focus()
    releaseSort()
    await expect(page.getByText('Loading users…', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('searchbox', { name: 'Search users' })).toBeFocused()
    delaySort = false
    await page
      .getByRole('button', { name: '28 actions for Searchable moderator', exact: true })
      .click()
    await expect(page).toHaveURL(/tab=events/)
    await expect(page.getByRole('tab', { name: 'Event log', exact: true })).toBeFocused()
    await expect(page.getByRole('row', { name: /Event first-page/ })).toBeVisible()
    expect(queries.at(-1)?.searchParams.get('targetUserId')).toBe(manager.user.id)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(page.getByRole('row', { name: /Event second-page/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /Event first-page/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Previous', exact: true }).click()
    await expect(page.getByRole('row', { name: /Event first-page/ })).toBeVisible()
    await page.getByRole('combobox', { name: 'Action', exact: true }).selectOption('user.banned')
    await expect.poll(() => queries.at(-1)?.searchParams.get('action')).toBe('user.banned')
    await expect(page.getByText('Latest events', { exact: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Event log', exact: true }).focus()
    await page.keyboard.press('Home')
    await expect(page.getByRole('tab', { name: 'Users', exact: true })).toBeFocused()
    await expect(page.getByRole('searchbox', { name: 'Search users' })).toHaveValue('Searchable')
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Feedback', exact: true })).toBeFocused()
    await expect(page.getByRole('row', { name: /Unavailable feedback/ })).toContainText(
      'Unavailable',
    )
    await expect(page.getByRole('row', { name: /Unavailable feedback/ })).not.toContainText(
      'Visible',
    )
    await page.getByRole('searchbox', { name: 'Search feedback' }).fill('specific title')
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect
      .poll(() => queries.at(-1)?.searchParams.get('feedbackQuery'))
      .toBe('specific title')
    delayEvents = true
    await page.getByRole('tab', { name: 'Event log', exact: true }).click()
    await lateRequest
    await page.getByRole('tab', { name: 'Users', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Moderated users' })).toBeVisible()
    releaseLate()
    await expect(page.getByRole('tabpanel')).toHaveCount(1)
    await expect(page.getByRole('region', { name: 'Moderation events' })).toHaveCount(0)
    await page.setViewportSize({ width: 375, height: 812 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  } finally {
    releaseLate()
    releaseSort()
    await manager.cleanup()
  }
})
