import { storyUrl } from '../test-input'
import { expect, test } from '@playwright/test'

test('production feedback rows label all fields before excerpts, with class and zone first', async ({
  page,
}) => {
  const posts = [
    {
      id: 'zone',
      classification: {
        gameId: 'eqlegends',
        topicId: 'encounters',
        intent: 'adjust',
        details: { zone: 'Example zone', names: ['Example encounter'] },
      },
    },
    {
      id: 'ability',
      classification: {
        gameId: 'eqlegends',
        topicId: 'abilities',
        intent: 'broken',
        details: { classes: 'Example class', names: ['First ability', 'Second ability'] },
      },
    },
    {
      id: 'item',
      classification: {
        gameId: 'eqlegends',
        topicId: 'items',
        intent: 'adjust',
        details: { classes: 'Example build', names: ['Example item'] },
      },
    },
  ]
  await page.goto(storyUrl('feedback-postrow-metadata-explorations--rounded-tags-first', { posts }))
  const rows = page.locator('article')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0).locator('dt')).toHaveText(['Zone', 'NPCs / encounters'])
  await expect(rows.nth(0).locator('dd')).toHaveText(['Example zone', 'Example encounter'])
  await expect(rows.nth(1).locator('dt')).toHaveText(['Class', 'Spells / abilities'])
  await expect(rows.nth(1).locator('dd')).toHaveText([
    'Example class',
    'First ability, Second ability',
  ])
  await expect(rows.nth(2).locator('dt')).toHaveText(['Class / build', 'Items'])
  for (const row of await rows.all()) {
    const labels = await row.locator('.labels').boundingBox()
    const fields = await row.locator('dl').boundingBox()
    const excerpt = await row.locator('.row-excerpt').boundingBox()
    expect(labels!.y + labels!.height).toBeLessThanOrEqual(fields!.y)
    expect(fields!.y + fields!.height).toBeLessThanOrEqual(excerpt!.y)
  }
})

test('production metadata keeps class-only context, omits empty fields, and wraps long names', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 })
  const longNames = [
    'A deliberately long first demonstration ability name',
    'A deliberately long second demonstration ability name',
    'One final demonstration ability name',
  ]
  const posts = [
    {
      id: 'class-only',
      classification: {
        gameId: 'eqlegends',
        topicId: 'abilities',
        intent: 'adjust',
        details: { classes: 'Example class' },
      },
    },
    {
      id: 'empty',
      classification: { gameId: 'eqlegends', topicId: 'general', intent: 'question', details: {} },
    },
    {
      id: 'long',
      classification: {
        gameId: 'eqlegends',
        topicId: 'abilities',
        intent: 'adjust',
        details: { classes: 'Example class', names: longNames },
      },
    },
  ]
  await page.goto(storyUrl('feedback-postrow-metadata-explorations--rounded-tags-first', { posts }))
  const rows = page.locator('article')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0).locator('dt')).toHaveText(['Class'])
  await expect(rows.nth(0).locator('dd')).toHaveText(['Example class'])
  await expect(rows.nth(1).locator('dl')).toHaveCount(0)
  await expect(rows.nth(2).locator('dd').last()).toContainText(
    'One final demonstration ability name',
  )
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
