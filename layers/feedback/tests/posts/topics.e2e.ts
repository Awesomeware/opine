import { expect, test, type Locator, type Page } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { closeDatabase, getDatabase } from '../../../../server/db/index.ts'
import { createMember } from '../../../auth/tests/fixtures.ts'
import { feedbackPost } from '../../server/schema.ts'
import type { FeedbackClassification } from '../../shared/posts/classification.ts'
import { classification } from '../fixtures.ts'

async function setClasses(page: Page, input: Locator, value: string) {
  const remove = page.getByRole('button', {
    name: /^Remove (Druid|Wizard|Cleric|Warrior)$/,
  })
  while (await remove.count()) await remove.first().click()
  for (const name of value ? value.split(' / ') : []) {
    await input.fill(name)
    await input.press('Enter')
    await expect(page.getByRole('button', { name: `Remove ${name}`, exact: true })).toBeVisible()
  }
  await expect(input).toHaveValue('')
}

async function expectClasses(page: Page, input: Locator, value: string) {
  await expect(input).toHaveValue('')
  const selected = value ? value.split(' / ') : []
  await expect(
    page.getByRole('button', { name: /^Remove (Druid|Wizard|Cleric|Warrior)$/ }),
  ).toHaveCount(selected.length)
  for (const name of selected) {
    await expect(page.getByRole('button', { name: `Remove ${name}`, exact: true })).toBeVisible()
  }
}

test.afterAll(closeDatabase)
const headers = (cookie?: string) => ({
  origin: process.env.BETTER_AUTH_URL!,
  ...(cookie ? { cookie } : {}),
})

test('administrators have no topic management navigation or catalog API', async ({
  page,
  request,
}) => {
  const admin = await createMember({ roles: ['administrator'] })
  try {
    await page.context().addCookies([admin.cookie])
    await page.goto('/feedback')
    await expect(page.getByRole('link', { name: 'Statistics', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Manage topics', exact: true })).toHaveCount(0)
    for (const [method, endpoint] of [
      ['GET', '/api/feedback/tags'],
      ['POST', '/api/feedback/tags'],
      ['PATCH', '/api/feedback/tags/10000000-0000-4000-8000-000000000002'],
    ] as const) {
      const response = await request.fetch(endpoint, {
        method,
        headers: headers(admin.cookieHeader),
        ...(method === 'GET' ? {} : { data: { name: 'Unwritable topic' } }),
      })
      expect(response.status(), `${method} ${endpoint}`).toBe(404)
    }
  } finally {
    await admin.cleanup()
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
    const spells = topics.getByRole('radio', {
      name: 'Classes, builds, spells and abilities',
      exact: true,
    })
    await spells.focus()
    await spells.press('Space')
    await topics.getByLabel('Search choices', { exact: true }).fill('Classes')
    await expect(topics.getByRole('radio')).toHaveCount(1)
    await expect(
      topics.getByRole('radio', { name: 'Classes and builds', exact: true }),
    ).toHaveCount(0)
    const broken = intent.getByRole('radio', { name: 'Something seems broken', exact: true })
    await broken.focus()
    await broken.press('Space')
    await page.getByRole('button', { name: 'Add spell or ability names', exact: true }).click()
    await page.getByLabel('Spell or ability names 1', { exact: true }).fill('Uncatalogued spell')
    const classes = page.getByLabel('Class or class combination (optional)', { exact: true })
    await classes.focus()
    await expect(classes).toBeFocused()
    await setClasses(page, classes, 'Druid / Wizard')
    await page
      .getByLabel('Title', { exact: true })
      .fill('A spell occasionally misses its visual cue')
    await page
      .getByLabel('Feedback', { exact: true })
      .fill('I expected a visible cast; instead the effect was invisible.')
    await expect(page.getByText('Add more details (optional)', { exact: true })).toHaveCount(0)
    await expect(page.getByLabel('Rank or version (optional)', { exact: true })).toHaveCount(0)
    await expectClasses(page, classes, 'Druid / Wizard')
    await topics.getByLabel('Search choices', { exact: true }).fill('General')
    await topics.getByRole('radio', { name: 'General game feedback', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('Class or class combination')
    await expect(page.getByRole('alert')).toContainText('Spell or ability names')
    await page.getByRole('button', { name: 'Keep current classification', exact: true }).click()
    await expectClasses(page, classes, 'Druid / Wizard')
    await expect(page.getByLabel('Spell or ability names 1', { exact: true })).toHaveValue(
      'Uncatalogued spell',
    )
    await topics.getByRole('radio', { name: 'General game feedback', exact: true }).click()
    await page.getByRole('button', { name: 'Discard affected details', exact: true }).click()
    await expect(page.getByLabel('Spell or ability names 1', { exact: true })).toHaveCount(0)
    await expect(classes).toHaveCount(0)
    await expect(page.getByText('Add more details (optional)', { exact: true })).toHaveCount(0)
    await intent.getByRole('radio', { name: 'Share an experience', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(
      intent.getByRole('radio', { name: 'Share an experience', exact: true }),
    ).toBeChecked()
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

test('combined topic creates and edits with both, either, or neither optional detail', async ({
  page,
  request,
}) => {
  const author = await createMember()
  const topicName = 'Classes, builds, spells and abilities'
  const variants: FeedbackClassification['details'][] = [
    { classes: 'Druid / Wizard', names: ['Moonfire', 'Healing Touch'] },
    { classes: 'Cleric / Warrior' },
    { names: ['Shared ability'] },
    {},
  ]
  try {
    await page.context().addCookies([author.cookie])
    await page.goto('/feedback/new')
    await page.getByLabel('Title', { exact: true }).fill('Class and spell balance')
    await page
      .getByLabel('Feedback', { exact: true })
      .fill('Healing needs a clearer role in groups.')
    const topics = page.getByRole('group', { name: 'What is this about?', exact: true })
    await topics.getByLabel('Search choices', { exact: true }).fill('Classes')
    await expect(topics.getByRole('radio')).toHaveCount(1)
    await topics.getByRole('radio', { name: topicName, exact: true }).check()
    await page.getByRole('radio', { name: 'Adjust something', exact: true }).check()
    let postId: string | undefined
    for (const [index, details] of variants.entries()) {
      const classValue = typeof details.classes === 'string' ? details.classes : ''
      const names = Array.isArray(details.names) ? details.names : []
      const classes = page.getByLabel('Class or class combination (optional)', { exact: true })
      await setClasses(page, classes, classValue)
      const removeName = page.getByRole('button', { name: /^Remove Spell or ability names / })
      while (await removeName.count()) await removeName.first().click()
      for (const [nameIndex, name] of names.entries()) {
        await page.getByRole('button', { name: 'Add spell or ability names', exact: true }).click()
        await page.getByLabel(`Spell or ability names ${nameIndex + 1}`, { exact: true }).fill(name)
      }
      await page
        .getByRole('button', {
          name: index === 0 ? 'Submit feedback' : 'Save changes',
          exact: true,
        })
        .click()
      await expect(page.getByRole('button', { name: 'Edit feedback', exact: true })).toBeVisible()
      postId ??= new URL(page.url()).pathname.split('/').at(-1)!
      const saved = (await (await request.get(`/api/feedback/posts/${postId}`)).json()).post
      expect(saved.classification).toEqual(
        classification({
          topicId: 'abilities',
          intent: 'adjust',
          details,
        }),
      )
      await page.reload()
      await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
      await expect(page.getByRole('radio', { name: topicName, exact: true })).toBeChecked()
      await expectClasses(page, classes, classValue)
      await expect(removeName).toHaveCount(names.length)
      for (const [nameIndex, name] of names.entries()) {
        await expect(
          page.getByLabel(`Spell or ability names ${nameIndex + 1}`, { exact: true }),
        ).toHaveValue(name)
      }
    }
    await page.getByRole('button', { name: 'Cancel edit', exact: true }).click()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, author.user.id))
    await author.cleanup()
  }
})

test('item class context supports keyboard creation, editing and reload', async ({
  page,
  request,
}) => {
  const author = await createMember()
  try {
    await page.context().addCookies([author.cookie])
    await page.goto('/feedback/new')
    await page.getByLabel('Title', { exact: true }).fill('Equipment for hybrid builds')
    await page
      .getByLabel('Feedback', { exact: true })
      .fill('This equipment needs clearer class requirements.')
    const topics = page.getByRole('group', { name: 'What is this about?', exact: true })
    await topics.getByLabel('Search choices', { exact: true }).fill('Items')
    const items = topics.getByRole('radio', { name: 'Items and equipment', exact: true })
    await items.focus()
    await items.press('Space')
    const intent = page.getByRole('radio', { name: 'Adjust something', exact: true })
    await intent.focus()
    await intent.press('Space')
    const classes = page.getByLabel('Relevant class or build (optional)', { exact: true })
    await classes.focus()
    await setClasses(page, classes, 'Druid / Wizard')
    await page.getByRole('button', { name: 'Submit feedback', exact: true }).click()
    await page.waitForURL(/\/feedback\/[A-Za-z0-9_-]{12}$/)
    const postId = new URL(page.url()).pathname.split('/').at(-1)!
    for (const [index, value] of ['Druid / Wizard', 'Cleric / Warrior', ''].entries()) {
      if (index > 0) {
        await setClasses(page, classes, value)
        await page.getByRole('button', { name: 'Save changes', exact: true }).click()
        await expect(page.getByRole('button', { name: 'Edit feedback', exact: true })).toBeVisible()
      }
      const saved = (await (await request.get(`/api/feedback/posts/${postId}`)).json()).post
      expect(saved.classification.topicId).toBe('items')
      expect(saved.classification.details).toEqual(value ? { classes: value } : {})
      await page.reload()
      await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
      await expectClasses(page, classes, value)
    }
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, author.user.id))
    await author.cleanup()
  }
})

test('zone choices block uncommitted text and persist single replacements through edits', async ({
  page,
  request,
}) => {
  const author = await createMember()
  try {
    await page.context().addCookies([author.cookie])
    await page.goto('/feedback/new')
    await page.getByLabel('Title', { exact: true }).fill('Zone encounter pacing')
    await page.getByLabel('Feedback', { exact: true }).fill('Encounters need clearer respawn cues.')
    const topics = page.getByRole('group', { name: 'What is this about?', exact: true })
    await topics.getByLabel('Search choices', { exact: true }).fill('Zones')
    const encounters = topics.getByRole('radio', {
      name: 'Zones, NPCs, and encounters',
      exact: true,
    })
    await encounters.check()
    const adjust = page.getByRole('radio', { name: 'Adjust something', exact: true })
    await adjust.check()
    const zone = page.getByRole('combobox', { name: 'Zone (optional)', exact: true })
    const submit = page.getByRole('button', { name: 'Submit feedback', exact: true })
    await zone.fill('Invented zone')
    await zone.press('Tab')
    await expect(zone).toHaveValue('Invented zone')
    await expect(encounters).toBeDisabled()
    await expect(
      page.getByRole('radio', { name: 'Something seems broken', exact: true }),
    ).toBeDisabled()
    await expect(submit).toBeDisabled()
    await zone.fill('greater faydark')
    await zone.press('Enter')
    await expect(
      page.getByRole('button', { name: 'Remove Greater Faydark', exact: true }),
    ).toBeVisible()
    await expect(zone).toHaveValue('')
    await expect(submit).toBeEnabled()
    await submit.click()
    await page.waitForURL(/\/feedback\/[A-Za-z0-9_-]{12}$/)
    const postId = new URL(page.url()).pathname.split('/').at(-1)!
    for (const [index, value] of ['Greater Faydark', 'Lake Nerius', ''].entries()) {
      if (index > 0) {
        if (value) {
          await zone.fill(value)
          await zone.press('Enter')
          await expect(
            page.getByRole('button', { name: 'Remove Greater Faydark', exact: true }),
          ).toHaveCount(0)
        } else {
          await page.getByRole('button', { name: 'Remove Lake Nerius', exact: true }).click()
        }
        await page.getByRole('button', { name: 'Save changes', exact: true }).click()
        await expect(page.getByRole('button', { name: 'Edit feedback', exact: true })).toBeVisible()
      }
      const saved = (await (await request.get(`/api/feedback/posts/${postId}`)).json()).post
      expect(saved.classification).toEqual(
        classification({
          topicId: 'encounters',
          intent: 'adjust',
          details: value ? { zone: value } : {},
        }),
      )
      await page.reload()
      await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
      await expect(zone).toHaveValue('')
      await expect(
        page.getByRole('button', { name: /^Remove (Greater Faydark|Lake Nerius)$/ }),
      ).toHaveCount(value ? 1 : 0)
      if (value)
        await expect(
          page.getByRole('button', { name: `Remove ${value}`, exact: true }),
        ).toBeVisible()
    }
    await page.getByRole('button', { name: 'Cancel edit', exact: true }).click()
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, author.user.id))
    await author.cleanup()
  }
})

test('legacy unknown class chips remain visible until explicitly removed during editing', async ({
  page,
  request,
}) => {
  const author = await createMember()
  const { createFeedbackPost } = await import('../fixtures.ts')
  const post = await createFeedbackPost({
    authorId: author.user.id,
    classification: classification({
      topicId: 'abilities',
      details: { classes: 'druid / Retired class' },
    }),
  })
  try {
    await page.context().addCookies([author.cookie])
    await page.goto(`/feedback/${post.publicId}`)
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Remove Druid', exact: true })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Remove Retired class', exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Cancel edit', exact: true }).click()
    const unchanged = (await (await request.get(`/api/feedback/posts/${post.publicId}`)).json())
      .post
    expect(unchanged.classification.details.classes).toBe('druid / Retired class')
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    await page.getByRole('button', { name: 'Remove Retired class', exact: true }).click()
    await page.getByRole('button', { name: 'Save changes', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Edit feedback', exact: true })).toBeVisible()
    const saved = (await (await request.get(`/api/feedback/posts/${post.publicId}`)).json()).post
    expect(saved.classification.details.classes).toBe('Druid')
    await page.reload()
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Remove Druid', exact: true })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Remove Retired class', exact: true }),
    ).toHaveCount(0)
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, author.user.id))
    await author.cleanup()
  }
})

test('create and edit reject invalid classifications and extra fields without changing stored feedback', async ({
  request,
}) => {
  const author = await createMember()
  const { createFeedbackPost } = await import('../fixtures.ts')
  const post = await createFeedbackPost({ authorId: author.user.id })
  const input = {
    title: 'Current feedback',
    description: 'Only visible details are writable.',
    classification: classification(),
  }
  const rejected: { data: Record<string, unknown>; field: 'form' | 'classification' }[] = [
    { data: { ...input, unexpected: 'extra post field' }, field: 'form' },
    ...[
      { ...input.classification, gameId: 'unknown-game' },
      { ...input.classification, topicId: 'unknown-topic' },
      { ...input.classification, intent: 'unknown-intent' },
      { ...input.classification, details: { classes: 'Inapplicable to general feedback' } },
      { ...input.classification, unexpected: 'extra classification field' },
      classification({ topicId: 'abilities', details: { classes: 'Invented class' } }),
      classification({ topicId: 'encounters', details: { zone: 'Invented zone' } }),
    ].map((invalidClassification) => ({
      data: { ...input, classification: invalidClassification },
      field: 'classification' as const,
    })),
  ]
  try {
    for (const { data, field } of rejected) {
      for (const method of ['POST', 'PATCH']) {
        const response = await request.fetch(
          method === 'POST' ? '/api/feedback/posts' : `/api/feedback/posts/${post.publicId}`,
          {
            method,
            headers: headers(author.cookieHeader),
            data,
          },
        )
        expect(response.status(), `${method}: ${JSON.stringify(data)}`).toBe(400)
        expect((await response.json()).data.fieldErrors).toHaveProperty(field)
      }
    }
    for (const invalid of [
      classification({ topicId: 'abilities', details: { classes: 'Invented class' } }),
      classification({ topicId: 'encounters', details: { zone: 'Invented zone' } }),
    ]) {
      for (const method of ['POST', 'PATCH']) {
        const response = await request.fetch(
          method === 'POST' ? '/api/feedback/posts' : `/api/feedback/posts/${post.publicId}`,
          { method, headers: headers(), data: { ...input, classification: invalid } },
        )
        expect(
          response.status(),
          `Anonymous ${method}: invalid option is validated before authentication`,
        ).toBe(400)
        expect((await response.json()).data.fieldErrors).toHaveProperty('classification')
      }
    }
    const saved = (await (await request.get(`/api/feedback/posts/${post.publicId}`)).json()).post
    expect(saved.title).toBe(post.title)
    expect(saved.description).toBe(post.description)
    expect(saved.classification).toEqual(post.classification)
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, author.user.id))
    await author.cleanup()
  }
})

test('public and manager lists combine literal contextual search, topic OR and intent before pagination', async ({
  request,
}) => {
  const manager = await createMember({ roles: ['community-manager'] })
  const primary = { id: 'abilities' }
  const alternate = { id: 'items' }
  const { createFeedbackPost } = await import('../fixtures.ts')
  try {
    const matching = await createFeedbackPost({
      authorId: manager.user.id,
      title: 'The contextual search target',
      createdAt: new Date('2020-01-01'),
      classification: classification({
        topicId: primary.id,
        intent: 'broken',
        details: { names: ['Unknown 50%_spell'] },
      }),
    })
    for (let index = 0; index < 21; index++) {
      await createFeedbackPost({
        authorId: manager.user.id,
        title: `Newer distractor ${index}`,
        classification: classification({
          topicId: primary.id,
          intent: 'praise',
          details: { names: ['Unknown 50xxspell'] },
        }),
      })
    }
    for (const endpoint of ['/api/feedback/posts', '/api/feedback/review']) {
      const query = new URLSearchParams({
        topics: `${primary.id},${alternate.id}`,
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
    await manager.cleanup()
  }
})

test('progression systems selected by keyboard persist as distinct choices including commas', async ({
  page,
  request,
}) => {
  const author = await createMember()
  const selected = ['Item, Spell, Discipline upgrades', 'Motes and fragments']
  try {
    await page.context().addCookies([author.cookie])
    await page.goto('/feedback/new')
    await page.getByLabel('Title', { exact: true }).fill('Upgrade rewards need clearer pacing')
    await page.getByLabel('Feedback', { exact: true }).fill('Mote rewards vary across upgrades.')
    const topics = page.getByRole('group', { name: 'What is this about?', exact: true })
    await topics.getByLabel('Search choices', { exact: true }).fill('Progression')
    await topics.getByRole('radio', { name: 'Progression and rewards', exact: true }).press('Space')
    await page.getByRole('radio', { name: 'Adjust something', exact: true }).check()
    const systems = page.getByRole('combobox', {
      name: 'Progression system (optional)',
      exact: true,
    })
    for (const value of selected) {
      await systems.fill(value)
      await systems.press('Enter')
      await expect(page.getByRole('button', { name: `Remove ${value}`, exact: true })).toBeVisible()
    }
    await page.getByRole('button', { name: 'Submit feedback', exact: true }).click()
    await page.waitForURL(/\/feedback\/[A-Za-z0-9_-]{12}$/)
    const postId = new URL(page.url()).pathname.split('/').at(-1)!
    const saved = (await (await request.get(`/api/feedback/posts/${postId}`)).json()).post
    expect(saved.classification.details).toEqual({ systems: selected.join(' / ') })
    await page.reload()
    await page.getByRole('button', { name: 'Edit feedback', exact: true }).click()
    for (const value of selected) {
      await expect(page.getByRole('button', { name: `Remove ${value}`, exact: true })).toBeVisible()
    }
    await expect(systems).toHaveValue('')
  } finally {
    await getDatabase().delete(feedbackPost).where(eq(feedbackPost.authorId, author.user.id))
    await author.cleanup()
  }
})
