import { expect, test } from '@playwright/test'
const story = (id: string) => `/iframe.html?id=${id}&viewMode=story`

test('grouped choices support keyboard selection and search', async ({ page }) => {
  await page.goto(story('ui-groupedchoice--default'))
  const library = page.getByRole('radio', { name: 'Library', exact: true })
  await library.focus()
  await page.keyboard.press('Space')
  await expect(library).toBeChecked()
  await page.getByRole('searchbox').fill('park')
  await expect(page.getByRole('radio')).toHaveCount(1)
  await page.getByRole('radio', { name: 'Park', exact: true }).check()
})

test('text entries manage limits and keyboard focus', async ({ page }) => {
  await page.goto(story('ui-textentries--empty'))
  await page.getByRole('button', { name: 'Add names' }).click()
  await expect(page.getByRole('textbox', { name: 'Names 1' })).toBeFocused()
  await page.getByRole('textbox').fill('A free-text name')
  await page.getByRole('button', { name: 'Remove Names 1' }).click()
  await expect(page.getByRole('button', { name: 'Add names' })).toBeFocused()
  await page.goto(story('ui-textentries--at-limit'))
  await expect(page.getByRole('textbox')).toHaveCount(5)
  await expect(page.getByRole('button', { name: 'Add names' })).toHaveCount(0)
})

test('classification preserves drafts until affected details are explicitly discarded', async ({
  page,
}) => {
  await page.goto(story('feedback-classificationform--populated'))
  await page.getByRole('radio', { name: 'General game feedback', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Spell or ability names')
  await page.getByRole('button', { name: 'Keep current classification' }).click()
  await expect(page.getByRole('radio', { name: 'Spells and abilities', exact: true })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'Spells and abilities', exact: true })).toBeFocused()
  await expect(
    page.getByRole('textbox', { name: 'Spell or ability names 1', exact: true }),
  ).toHaveValue('Moonfire')
  await page.getByRole('radio', { name: 'General game feedback', exact: true }).click()
  await page.getByRole('button', { name: 'Discard affected details' }).click()
  await expect(
    page.getByRole('textbox', { name: 'Spell or ability names 1', exact: true }),
  ).toHaveCount(0)
  await page.getByRole('radio', { name: 'Share an experience', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Brief reproduction steps')
  await page.getByRole('button', { name: 'Discard affected details' }).click()
  await expect(page.getByRole('radio', { name: 'Share an experience', exact: true })).toBeChecked()
})

test('stored templates retain their privacy notice and survive returning to the original topic', async ({
  page,
}) => {
  await page.goto(story('feedback-classificationform--stored-service-template'))
  await expect(
    page.getByText('Describe the support process and experience', { exact: false }),
  ).toBeVisible()
  await expect(page.getByLabel('Service channel (optional)')).toHaveValue('Email')
  await page.getByRole('radio', { name: 'General game feedback', exact: true }).click()
  await page.getByRole('button', { name: 'Discard affected details' }).click()
  await page.getByRole('radio', { name: 'Customer service', exact: true }).check()
  await expect(page.getByLabel('Service channel (optional)')).toBeVisible()
  await expect(
    page.getByText('Describe the support process and experience', { exact: false }),
  ).toBeVisible()
})

test('all contextual templates render through the production form at narrow widths', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(story('feedback-classificationform--all-templates'))
  const topics = page.getByRole('group', { name: 'What is this about?', exact: true })
  const choices = topics.getByRole('radio')
  await expect(choices).toHaveCount(18)
  for (const choice of await choices.all()) {
    await choice.check()
    await expect(choice).toBeChecked()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await page.getByRole('searchbox').fill('Spells')
  await expect(topics.getByRole('radio')).toHaveCount(1)
  await topics.getByRole('radio').check()
  await expect(page.getByRole('button', { name: 'Add spell or ability names' })).toBeVisible()
})

test('compact feedback nature choices retain keyboard selection and selected guidance', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 900 })
  await page.goto(story('feedback-classificationform--empty'))
  const nature = page.getByRole('group', {
    name: 'What is the nature of the feedback?',
    exact: true,
  })
  await expect(nature.getByRole('radio', { checked: true })).toHaveCount(0)
  const adjust = nature.getByRole('radio', { name: 'Adjust something', exact: true })
  await adjust.focus()
  await page.keyboard.press('Space')
  await expect(adjust).toBeChecked()
  await expect(adjust).toHaveAccessibleDescription(/What feels off/)
  await page.keyboard.press('ArrowRight')
  const suggest = nature.getByRole('radio', { name: 'Suggest something new', exact: true })
  await expect(suggest).toBeChecked()
  await expect(suggest).toHaveAccessibleDescription(/What is missing/)
  await expect(nature.getByText('What feels off', { exact: false })).toHaveCount(0)
  expect((await nature.boundingBox())!.height).toBeLessThan(240)
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('scrollable choices keep a visible stationary bottom border', async ({ page }) => {
  await page.goto(story('ui-groupedchoice--scrollable'))
  const frame = page.locator('.options')
  const before = await frame.boundingBox()
  const metrics = await frame.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      height: element.clientHeight,
      content: element.scrollHeight,
      border: parseFloat(style.borderBottomWidth),
      style: style.borderBottomStyle,
    }
  })
  expect(metrics.content).toBeGreaterThan(metrics.height)
  expect(metrics.border).toBeGreaterThan(0)
  expect(metrics.style).toBe('solid')
  await frame.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await expect(page.getByRole('radio', { name: 'Destination 20', exact: true })).toBeInViewport()
  expect(await frame.boundingBox()).toEqual(before)
})

test('classes and builds no longer asks for play context', async ({ page }) => {
  await page.goto(story('feedback-classificationform--all-templates'))
  await page.getByRole('radio', { name: 'Classes and builds', exact: true }).check()
  await expect(page.getByLabel('Class or class combination (optional)')).toBeVisible()
  await expect(page.getByLabel('Level range (optional)')).toBeVisible()
  await expect(page.getByLabel('Play context (optional)')).toHaveCount(0)
})
