import { expect, test } from '@playwright/test'
import { eq, inArray } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { eventLog } from '../../../../server/events/schema.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { rateLimit } from '../../../auth/server/schema.ts'
import { feedbackPost } from '../../server/schema.ts'
import { createFeedbackPost } from '../fixtures.ts'

test.afterAll(async () => {
  // Reload/shared-link journeys share a loopback IP with the following tests.
  // Discard their incidental auth request budget, as the restart suite does.
  await getDatabase().delete(rateLimit)
  await closeDatabase()
})

test('moderation links restore filters, drill-downs and cursor pages for another manager', async ({
  page,
  browser,
}) => {
  const manager = await createMember({
    seed: `${test.info().title}:manager`,
    roles: ['community-manager'],
  })
  const colleague = await createMember({
    seed: `${test.info().title}:colleague`,
    roles: ['community-manager'],
  })
  const member = await createMember({
    seed: `${test.info().title}:member`,
    name: 'Shareable moderation member',
  })
  const visible = await createFeedbackPost({
    authorId: member.user.id,
    title: 'Shareable visible feedback',
  })
  const deleted = await createFeedbackPost({
    authorId: member.user.id,
    title: 'Shareable deleted feedback',
    archivedAt: new Date(),
  })
  const db = getDatabase()
  const otherContext = await browser.newContext()
  try {
    await db.insert(eventLog).values([
      ...Array.from({ length: 32 }, (_, index) => ({
        actorId: manager.user.id,
        targetUserId: member.user.id,
        eventType: 'user.timed_out',
        createdAt: new Date(Date.now() - (index + 1) * 60000),
        details: { postId: visible.id },
      })),
      {
        actorId: manager.user.id,
        targetUserId: member.user.id,
        eventType: 'post.archived',
        details: { postId: deleted.id },
      },
    ])
    await page.context().addCookies([manager.cookie])
    await otherContext.addCookies([colleague.cookie])
    const shared = await otherContext.newPage()
    await page.goto(
      `/feedback/moderation?userQuery=${encodeURIComponent(member.user.name)}&userSort=timeouts`,
    )
    await expect(page.getByRole('searchbox', { name: 'Search users' })).toHaveValue(
      member.user.name,
    )
    await expect(page.getByRole('columnheader', { name: /Timeouts/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    await expect(page.getByRole('row').filter({ hasText: member.user.id })).toBeVisible()
    // Both changes occur before the first router navigation can commit.
    await page.evaluate(() => {
      const status = document.querySelector<HTMLSelectElement>(
        '[aria-labelledby="moderation-status-label"]',
      )!
      const period = document.querySelector<HTMLSelectElement>(
        '[aria-labelledby="moderation-period-label"]',
      )!
      status.value = 'none'
      status.dispatchEvent(new Event('change', { bubbles: true }))
      period.value = '7'
      period.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await expect.poll(() => new URL(page.url()).searchParams.get('restriction')).toBe('none')
    await expect.poll(() => new URL(page.url()).searchParams.get('days')).toBe('7')
    await page.reload()
    await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toHaveValue('none')
    await expect(page.getByRole('combobox', { name: 'Period', exact: true })).toHaveValue('7')
    await page.getByRole('searchbox', { name: 'Search users' }).fill('Unsubmitted draft')
    expect(new URL(page.url()).searchParams.get('userQuery')).toBe(member.user.name)
    await page.getByRole('searchbox', { name: 'Search users' }).fill(member.user.name)
    await page.getByRole('tab', { name: 'Feedback', exact: true }).click()
    await page.getByRole('searchbox', { name: 'Search feedback' }).fill('Shareable')
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect.poll(() => new URL(page.url()).searchParams.get('feedbackQuery')).toBe('Shareable')
    await page.getByRole('checkbox', { name: 'Show deleted' }).check()
    const deletedRow = page.getByRole('row').filter({ hasText: deleted.title })
    await expect(deletedRow).toContainText('Deleted')
    const feedbackLink = page.url()
    await shared.goto(feedbackLink)
    await expect(shared.getByRole('tab', { name: 'Feedback', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(shared.getByRole('searchbox', { name: 'Search feedback' })).toHaveValue(
      'Shareable',
    )
    await expect(shared.getByRole('checkbox', { name: 'Show deleted' })).toBeChecked()
    await expect(shared.getByRole('row').filter({ hasText: deleted.title })).toBeVisible()
    await deletedRow.getByRole('button', { name: /actions for/ }).click()
    await expect.poll(() => new URL(page.url()).searchParams.get('postId')).toBe(deleted.id)
    await shared.goto(page.url())
    await expect(shared.getByRole('region', { name: 'Moderation events' })).toContainText(
      deleted.title,
    )
    await shared.getByRole('checkbox', { name: 'Show deleted' }).uncheck()
    await expect(shared.getByRole('region', { name: 'Moderation events' })).not.toContainText(
      deleted.title,
    )
    await shared.goBack()
    await expect(shared.getByRole('checkbox', { name: 'Show deleted' })).toBeChecked()
    await expect(shared.getByRole('region', { name: 'Moderation events' })).toContainText(
      deleted.title,
    )
    await page.goBack()
    await expect(page.getByRole('tab', { name: 'Feedback', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await page
      .getByRole('row')
      .filter({ hasText: visible.title })
      .getByRole('button', { name: /actions for/ })
      .click()
    await page.getByRole('combobox', { name: 'Action', exact: true }).selectOption('user.timed_out')
    await expect.poll(() => new URL(page.url()).searchParams.get('action')).toBe('user.timed_out')
    const events = page.getByRole('region', { name: 'Moderation events' })
    await expect(events.locator('tbody tr')).toHaveCount(25)
    const firstPage = await events.locator('tbody tr').allTextContents()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(events.locator('tbody tr')).toHaveCount(7)
    const laterLink = page.url()
    expect(new URL(laterLink).searchParams.get('cursor')).toBeTruthy()
    const laterPage = await events.locator('tbody tr').allTextContents()
    await shared.goto(laterLink)
    const sharedEvents = shared.getByRole('region', { name: 'Moderation events' })
    await expect(sharedEvents.locator('tbody tr')).toHaveText(laterPage)
    await shared.getByRole('button', { name: 'Previous', exact: true }).click()
    await expect(sharedEvents.locator('tbody tr')).toHaveText(firstPage)
    await shared.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(sharedEvents.locator('tbody tr')).toHaveText(laterPage)
    const staleLink = new URL(laterLink)
    staleLink.searchParams.set(
      'cursor',
      Buffer.from(
        JSON.stringify({
          id: '00000000-0000-4000-8000-000000000001',
          createdAt: '2000-01-01T00:00:00.000Z',
        }),
      ).toString('base64url'),
    )
    await shared.goto(staleLink.href)
    await expect(sharedEvents).toContainText('No matching moderation events.')
    await shared.getByRole('button', { name: 'Latest', exact: true }).click()
    await expect(sharedEvents.locator('tbody tr')).toHaveText(firstPage)
    await page.goBack()
    await expect(events.locator('tbody tr')).toHaveText(firstPage)
    await page.goForward()
    await expect(events.locator('tbody tr')).toHaveText(laterPage)
    await page.getByRole('button', { name: 'Clear filter', exact: true }).click()
    await expect.poll(() => new URL(page.url()).searchParams.has('postId')).toBe(false)
    expect(new URL(page.url()).searchParams.has('cursor')).toBe(false)
    await page.getByRole('tab', { name: 'Users', exact: true }).click()
    await expect(page.getByRole('searchbox', { name: 'Search users' })).toHaveValue(
      member.user.name,
    )
    await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toHaveValue('none')
    await page.getByRole('button', { name: /actions for Shareable moderation member/ }).click()
    await expect
      .poll(() => new URL(page.url()).searchParams.get('targetUserId'))
      .toBe(member.user.id)
    expect(new URL(page.url()).searchParams.has('postId')).toBe(false)
    await shared.goto(page.url())
    await expect(
      shared.getByRole('region', { name: 'Moderation events' }).locator('tbody tr'),
    ).toHaveCount(25)
    const combinedLink = new URL(page.url())
    combinedLink.searchParams.set('postId', visible.id)
    await shared.goto(combinedLink.href)
    const drilldown = shared.locator('.drilldown')
    await expect(drilldown).toContainText(member.user.name)
    await expect(drilldown).toContainText(visible.title)
  } finally {
    await otherContext.close()
    await db.delete(eventLog).where(eq(eventLog.actorId, manager.user.id))
    await db.delete(feedbackPost).where(inArray(feedbackPost.id, [visible.id, deleted.id]))
    await manager.cleanup()
    await colleague.cleanup()
    await member.cleanup()
  }
})

test('malformed moderation URL values normalize without API errors or deleted-content opt-in', async ({
  page,
}) => {
  const manager = await createMember({
    seed: `${test.info().title}:manager`,
    roles: ['community-manager'],
  })
  const failures: string[] = []
  page.on('response', (response) => {
    if (response.url().includes('/api/feedback/moderation/') && response.status() >= 400)
      failures.push(response.url())
  })
  try {
    await page.context().addCookies([manager.cookie])
    await page.goto(
      '/feedback/moderation?tab=events&showDeleted=true&showDeleted=false&days=500&action=unknown&postId=bad&userOffset=-2&cursor=broken&direction=previous',
    )
    await expect(page.getByRole('region', { name: 'Moderation events' })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: 'Show deleted' })).not.toBeChecked()
    await expect(page.getByRole('combobox', { name: 'Period', exact: true })).toHaveValue('')
    await expect(page.getByRole('combobox', { name: 'Action', exact: true })).toHaveValue('')
    await expect.poll(() => new URL(page.url()).search).toBe('?tab=events')
    expect(failures).toEqual([])
  } finally {
    await manager.cleanup()
  }
})

test('overview pages restore from URL and reset only the table whose filters change', async ({
  page,
}) => {
  const manager = await createMember({
    seed: `${test.info().title}:manager`,
    roles: ['community-manager'],
  })
  const members = await Promise.all(
    Array.from({ length: 26 }, (_, index) =>
      createMember({
        seed: `${test.info().title}:member:${index}`,
        name: `Overview member ${index}`,
      }),
    ),
  )
  const posts = await Promise.all(
    members.map((member, index) =>
      createFeedbackPost({
        authorId: member.user.id,
        title: index === 0 ? 'Needle overview feedback' : `Other overview feedback ${index}`,
      }),
    ),
  )
  const database = getDatabase()
  try {
    await database.insert(eventLog).values(
      members.map((member, index) => ({
        actorId: manager.user.id,
        targetUserId: member.user.id,
        eventType: 'user.timed_out',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        details: { postId: posts[index]!.id },
      })),
    )
    await page.context().addCookies([manager.cookie])
    await page.goto(
      `/feedback/moderation?${new URLSearchParams({
        userQuery: 'Overview member',
        feedbackQuery: 'overview feedback',
        userOffset: '25',
        feedbackOffset: '25',
      })}`,
    )
    const users = page.getByRole('region', { name: 'Moderated users' }).locator('tbody tr')
    await expect(users).toHaveCount(1)
    const secondUserPage = await users.allTextContents()
    await page.getByRole('button', { name: 'Previous', exact: true }).click()
    await expect(users).toHaveCount(25)
    await page.goBack()
    await expect(users).toHaveText(secondUserPage)

    await page.getByRole('tab', { name: 'Feedback', exact: true }).click()
    const feedback = page.getByRole('region', { name: 'Moderated feedback' }).locator('tbody tr')
    await expect(feedback).toHaveCount(1)
    const secondFeedbackPage = await feedback.allTextContents()
    await page.reload()
    await expect(feedback).toHaveText(secondFeedbackPage)
    await page.getByRole('searchbox', { name: 'Search feedback' }).fill(posts[0]!.title)
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect(feedback).toHaveCount(1)
    await expect(feedback).toContainText(posts[0]!.title)
    await expect.poll(() => new URL(page.url()).searchParams.has('feedbackOffset')).toBe(false)
    expect(new URL(page.url()).searchParams.get('userOffset')).toBe('25')
    await page.getByRole('tab', { name: 'Users', exact: true }).click()
    await expect(users).toHaveText(secondUserPage)
    await page.getByRole('combobox', { name: 'Period', exact: true }).selectOption('30')
    await expect.poll(() => new URL(page.url()).searchParams.has('userOffset')).toBe(false)
  } finally {
    await database.delete(eventLog).where(eq(eventLog.actorId, manager.user.id))
    await database.delete(feedbackPost).where(
      inArray(
        feedbackPost.id,
        posts.map((post) => post.id),
      ),
    )
    await manager.cleanup()
    for (const member of members) await member.cleanup()
  }
})
