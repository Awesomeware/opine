import { expect, test } from '@playwright/test'

test('production feedback rows label all fields before excerpts, with class and zone first', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=feedback-postrow-metadata-explorations--rounded-tags-first')
  const rows = page.locator('article')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0).locator('dt')).toHaveText(['Zone', 'NPCs / encounters'])
  await expect(rows.nth(0).locator('dd')).toHaveText(['Everfrost Peaks', 'Karg IceBear'])
  await expect(rows.nth(1).locator('dt')).toHaveText(['Class', 'Spells / abilities'])
  await expect(rows.nth(1).locator('dd')).toHaveText([
    'Druid',
    'Share Form of the Great Wolf, Form of the Great Wolf',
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
  await page.goto(
    '/iframe.html?id=feedback-postrow-metadata-explorations--edge-cases&args=variant:tags-first',
  )
  const rows = page.locator('article')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0).locator('dt')).toHaveText(['Class'])
  await expect(rows.nth(0).locator('dd')).toHaveText(['Druid'])
  await expect(rows.nth(1).locator('dl')).toHaveCount(0)
  await expect(rows.nth(2).locator('dd').last()).toContainText(
    'One final demonstration ability name',
  )
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
