import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { eq, inArray } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { setUserRole } from '../../../auth/server/roles.ts'
import { feedbackPost, feedbackTag } from '../../server/schema.ts'
import { classification, createTag } from '../fixtures.ts'

test.afterAll(closeDatabase)
const headers = (cookie?: string) => ({
  origin: process.env.BETTER_AUTH_URL!,
  ...(cookie ? { cookie } : {}),
})
const topicInput = (name: string) => ({
  name,
  icon: null,
  description: 'A topic for public experiences.',
  group: 'experience',
  templateKey: 'none',
  templateVersion: 1,
})

test('topic administration preserves author ownership and rejects disabled new assignments', async ({
  page,
  request,
}) => {
  const admin = await createMember({ roles: ['administrator'] })
  const author = await createMember()
  const manager = await createMember({ roles: ['community-manager'] })
  const name = `Topic ${randomUUID().slice(0, 8)}`
  const topic = await createTag({ name })
  try {
    for (const [cookie, status] of [
      [undefined, 401],
      [author.cookieHeader, 403],
      [manager.cookieHeader, 403],
    ] as const) {
      expect(
        (
          await request.post('/api/feedback/tags', {
            headers: headers(cookie),
            data: topicInput(name),
          })
        ).status(),
      ).toBe(status)
    }
    const selected = classification({ primaryTopicId: topic.id })
    const created = await request.post('/api/feedback/posts', {
      headers: headers(author.cookieHeader),
      data: {
        title: 'The author owns classification',
        description: 'A public experience.',
        classification: selected,
      },
    })
    expect(created.status()).toBe(201)
    const post = await created.json()
    expect(
      (
        await request.patch(`/api/feedback/posts/${post.publicId}`, {
          headers: headers(admin.cookieHeader),
          data: {
            title: 'The author owns classification',
            description: 'A public experience.',
            classification: classification(),
          },
        })
      ).status(),
    ).toBe(403)
    const disabled = await request.patch(`/api/feedback/tags/${topic.id}`, {
      headers: headers(admin.cookieHeader),
      data: { ...topicInput(name), isActive: false, version: 1 },
    })
    expect(disabled.status()).toBe(200)
    expect(
      (
        await request.post('/api/feedback/posts', {
          headers: headers(manager.cookieHeader),
          data: {
            title: 'A new assignment',
            description: 'Unavailable topics cannot be selected.',
            classification: selected,
          },
        })
      ).status(),
    ).toBe(400)
    await page.context().addCookies([author.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    await expect(page.getByRole('radio', { name: new RegExp(name) })).toBeChecked()
    await page
      .getByLabel('Title', { exact: true })
      .fill('An existing disabled topic stays readable')
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(
      page.getByRole('heading', { name: 'An existing disabled topic stays readable' }),
    ).toBeVisible()
    expect(
      (await (await request.get(`/api/feedback/posts/${post.publicId}`)).json()).post
        .classification,
    ).toEqual(selected)
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, author.user.id))
    await getDatabase().delete(feedbackTag).where(eq(feedbackTag.id, topic.id))
    for (const member of [admin, author, manager]) await member.cleanup()
  }
})

test('keyboard classification preserves drafts until affected details are explicitly discarded', async ({
  page,
  request,
}) => {
  const author = await createMember()
  try {
    await page.context().addCookies([author.cookie])
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/feedback/new')
    const topics = page.getByRole('group', { name: 'What is this about?', exact: true })
    await expect(topics.getByRole('radio', { checked: true })).toHaveCount(0)
    const intent = page.getByRole('group', {
      name: 'What is the nature of the feedback?',
      exact: true,
    })
    await expect(intent.getByRole('radio', { checked: true })).toHaveCount(0)
    await topics.getByLabel('Search choices', { exact: true }).fill('Spells')
    const spells = topics.getByRole('radio', { name: 'Spells and abilities', exact: true })
    await spells.focus()
    await spells.press('Space')
    const broken = intent.getByRole('radio', { name: 'Something seems broken', exact: true })
    await broken.focus()
    await broken.press('Space')
    await page.getByRole('button', { name: 'Add spell or ability names', exact: true }).click()
    await page.getByLabel('Spell or ability names 1', { exact: true }).fill('Uncatalogued spell')
    await page
      .getByLabel('Title', { exact: true })
      .fill('A spell occasionally misses its visual cue')
    await page
      .getByLabel('Feedback', { exact: true })
      .fill('I expected a visible cast; instead the effect was invisible.')
    const more = page.getByText('Add more details (optional)', { exact: true })
    await more.focus()
    await more.press('Enter')
    await expect(more).toBeFocused()
    await page
      .getByLabel('Brief reproduction steps (optional)', { exact: true })
      .fill('Cast twice while moving.')
    await intent.getByRole('radio', { name: 'Share an experience', exact: true }).click()
    await page.getByRole('button', { name: 'Keep current classification', exact: true }).click()
    await expect(broken).toBeChecked()
    await expect(
      page.getByLabel('Brief reproduction steps (optional)', { exact: true }),
    ).toHaveValue('Cast twice while moving.')
    await intent.getByRole('radio', { name: 'Share an experience', exact: true }).click()
    await page.getByRole('button', { name: 'Discard affected details', exact: true }).click()
    await expect(
      page.getByLabel('Brief reproduction steps (optional)', { exact: true }),
    ).toHaveCount(0)
    await topics.getByLabel('Search choices', { exact: true }).fill('General')
    await topics.getByRole('radio', { name: 'General game feedback', exact: true }).click()
    await page.getByRole('button', { name: 'Keep current classification', exact: true }).click()
    await expect(page.getByLabel('Spell or ability names 1', { exact: true })).toHaveValue(
      'Uncatalogued spell',
    )
    await topics.getByRole('radio', { name: 'General game feedback', exact: true }).click()
    await page.getByRole('button', { name: 'Discard affected details', exact: true }).click()
    await expect(page.getByLabel('Spell or ability names 1', { exact: true })).toHaveCount(0)
    await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
      'A spell occasionally misses its visual cue',
    )
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    await page.getByRole('button', { name: 'Submit feedback', exact: true }).click()
    await page.waitForURL(/\/feedback\/[A-Za-z0-9_-]{12}$/)
    const postId = new URL(page.url()).pathname.split('/').at(-1)!
    const saved = (await (await request.get(`/api/feedback/posts/${postId}`)).json()).post
    expect(saved.classification).toEqual(classification())
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    await expect(
      page.getByRole('radio', { name: 'Share an experience', exact: true }),
    ).toBeChecked()
    await page.getByRole('button', { name: 'Cancel edit', exact: true }).click()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, author.user.id))
    await author.cleanup()
  }
})

test('topic retries authorize again and old classification payloads are rejected', async ({
  request,
}) => {
  const admin = await createMember({ roles: ['administrator'] })
  const name = `Retry ${randomUUID().slice(0, 8)}`
  try {
    const options = { headers: headers(admin.cookieHeader), data: topicInput(name) }
    expect((await request.post('/api/feedback/tags', options)).status()).toBe(201)
    await setUserRole(admin.user.id, 'administrator', false, null)
    expect((await request.post('/api/feedback/tags', options)).status()).toBe(403)
    for (const data of [
      { title: 'Missing classification', description: 'A valid body.' },
      {
        title: 'Old tag payload',
        description: 'A valid body.',
        tagIds: [],
        classification: classification(),
      },
    ]) {
      expect(
        (
          await request.post('/api/feedback/posts', { headers: headers(admin.cookieHeader), data })
        ).status(),
      ).toBe(400)
    }
    expect((await request.post('/api/feedback/tags', { data: topicInput('') })).status()).toBe(400)
  } finally {
    await getDatabase()
      .delete(feedbackTag)
      .where(inArray(feedbackTag.name, [name]))
    await admin.cleanup()
  }
})

test('confirmed topic metadata edits survive a failed catalog refresh without a repeated write', async ({
  page,
}) => {
  const admin = await createMember({ roles: ['administrator'] })
  const suffix = randomUUID().slice(0, 8)
  const names = [`Initial ${suffix}`, `Saved ${suffix}`, `Next ${suffix}`]
  const topic = await createTag({ name: names[0] })
  const versions: number[] = []
  let failCatalog = false
  try {
    await page.route(`**/api/feedback/tags/${topic.id}`, async (route) => {
      if (route.request().method() === 'PATCH')
        versions.push(route.request().postDataJSON().version)
      await route.continue()
    })
    await page.route('**/api/feedback/tags', async (route) => {
      if (failCatalog) await route.fulfill({ status: 503, json: {} })
      else await route.continue()
    })
    await page.context().addCookies([admin.cookie])
    await page.goto('/feedback/topics')
    const row = page.getByRole('region', { name: `${names[0]} topic`, exact: true })
    await row.getByLabel('Topic name', { exact: true }).fill(names[1]!)
    await row.getByLabel('Short description', { exact: true }).fill('Updated public guidance.')
    await row.getByLabel('Optional detail fields', { exact: true }).selectOption('abilities')
    failCatalog = true
    await row.getByRole('button', { name: 'Save topic', exact: true }).click()
    await expect(row.getByText('Topic saved.', { exact: true })).toBeVisible()
    await expect(
      page.getByText('Unable to load topic management. Please retry.', { exact: false }),
    ).toBeVisible()
    expect(versions).toEqual([1])
    const [saved] = await getDatabase()
      .select()
      .from(feedbackTag)
      .where(eq(feedbackTag.id, topic.id))
    expect(saved).toMatchObject({
      name: names[1],
      description: 'Updated public guidance.',
      templateKey: 'abilities',
      version: 2,
    })
    failCatalog = false
    await row.getByLabel('Topic name', { exact: true }).fill(names[2]!)
    await row.getByRole('button', { name: 'Save topic', exact: true }).click()
    await expect(page.getByRole('region', { name: `${names[2]} topic`, exact: true })).toBeVisible()
    expect(versions).toEqual([1, 2])
  } finally {
    await getDatabase().delete(feedbackTag).where(eq(feedbackTag.id, topic.id))
    await admin.cleanup()
  }
})

test('public and manager lists combine literal contextual search, topic OR and intent before pagination', async ({
  request,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const primary = await createTag({
    name: `Search ${randomUUID().slice(0, 8)}`,
    templateKey: 'abilities',
  })
  const related = await createTag({ name: `Related ${randomUUID().slice(0, 8)}` })
  const { createFeedbackPost } = await import('../fixtures.ts')
  try {
    const matching = await createFeedbackPost({
      authorId: manager.user.id,
      title: 'The contextual search target',
      createdAt: new Date('2020-01-01'),
      classification: classification({
        primaryTopicId: primary.id,
        relatedTopicIds: [related.id],
        intent: 'broken',
        templateKey: 'abilities',
        details: { names: ['Unknown 50%_spell'] },
      }),
    })
    for (let index = 0; index < 21; index++) {
      await createFeedbackPost({
        authorId: manager.user.id,
        title: `Newer distractor ${index}`,
        classification: classification({
          primaryTopicId: primary.id,
          intent: 'praise',
          templateKey: 'abilities',
          details: { names: ['Unknown 50xxspell'] },
        }),
      })
    }
    for (const endpoint of ['/api/feedback/posts', '/api/feedback/review']) {
      const query = new URLSearchParams({
        topics: `${primary.id},${related.id}`,
        intents: 'broken,experience',
        q: '50%_spell',
        limit: '1',
      })
      const response = await request.get(`${endpoint}?${query}`, {
        headers: headers(manager.cookieHeader),
      })
      expect(response.status()).toBe(200)
      const result = await response.json()
      const serialized = JSON.stringify(result)
      expect(serialized).toContain(matching.publicId)
      expect(serialized).not.toContain('Newer distractor')
      expect(serialized.split(matching.publicId).length - 1).toBe(1)
    }
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, manager.user.id))
    await getDatabase()
      .delete(feedbackTag)
      .where(inArray(feedbackTag.id, [primary.id, related.id]))
    await manager.cleanup()
  }
})
