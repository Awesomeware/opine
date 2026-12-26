import { expect, test } from '@playwright/test'
import { topics as gameTopics } from '../../layers/feedback/shared/games'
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

test('collapsible choices support keyboard disclosure and preserve expansion through search', async ({
  page,
}) => {
  await page.goto(story('ui-groupedchoice--collapsible'))
  const indoors = page.getByRole('button', { name: 'Indoors', exact: true })
  const outdoors = page.getByRole('button', { name: 'Outdoors', exact: true })
  await expect(indoors).toHaveAttribute('aria-expanded', 'false')
  await expect(outdoors).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('radio')).toHaveCount(0)
  await indoors.focus()
  await page.keyboard.press('Enter')
  await expect(indoors).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('radio', { name: 'Library', exact: true })).toBeVisible()
  await page.keyboard.press('Space')
  await expect(indoors).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('radio')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await page.getByRole('searchbox').fill('park')
  await expect(outdoors).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('radio', { name: 'Park', exact: true })).toBeVisible()
  await page.getByRole('searchbox').clear()
  await expect(indoors).toHaveAttribute('aria-expanded', 'true')
  await expect(outdoors).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('radio', { name: 'Library', exact: true })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Park', exact: true })).toHaveCount(0)

  await page.goto(story('ui-groupedchoice--collapsible-disabled'))
  await expect(indoors).toHaveAttribute('aria-expanded', 'true')
  await expect(indoors).toBeDisabled()
  await expect(outdoors).toHaveAttribute('aria-expanded', 'false')
  await expect(outdoors).toBeDisabled()
  await expect(page.getByRole('radio', { name: 'Library', exact: true })).toBeChecked()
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
  await page.getByRole('button', { name: 'Game experience', exact: true }).click()
  await page.getByRole('radio', { name: 'General game feedback', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Spell or ability names')
  await expect(page.getByRole('alert')).toContainText('Class or class combination')
  await page.getByRole('button', { name: 'Keep current classification' }).click()
  await expect(
    page.getByRole('radio', { name: 'Classes, builds, spells and abilities', exact: true }),
  ).toBeChecked()
  await expect(
    page.getByRole('radio', { name: 'Classes, builds, spells and abilities', exact: true }),
  ).toBeFocused()
  await expect(
    page.getByRole('textbox', { name: 'Spell or ability names 1', exact: true }),
  ).toHaveValue('Moonfire')
  await expect(page.getByRole('button', { name: 'Remove Druid', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Wizard', exact: true })).toBeVisible()
  await page.getByRole('radio', { name: 'General game feedback', exact: true }).click()
  await page.getByRole('button', { name: 'Discard affected details' }).click()
  await expect(
    page.getByLabel('Class or class combination (optional)', { exact: true }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('textbox', { name: 'Spell or ability names 1', exact: true }),
  ).toHaveCount(0)
  await page.getByRole('radio', { name: 'Share an experience', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Share an experience', exact: true })).toBeChecked()
})

test('game topics retain their privacy guidance when returning to the topic', async ({ page }) => {
  await page.goto(story('feedback-classificationform--service'))
  await expect(
    page.getByText('Describe the support process and experience', { exact: false }),
  ).toBeVisible()
  await expect(page.getByLabel('Service channel (optional)')).toHaveCount(0)
  await page.getByRole('button', { name: 'Game experience', exact: true }).click()
  await page.getByRole('radio', { name: 'General game feedback', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Customer service', exact: true }).check()
  await expect(page.getByLabel('Service channel (optional)')).toHaveCount(0)
  await expect(
    page.getByText('Describe the support process and experience', { exact: false }),
  ).toBeVisible()
})

test('all topics show only essential context through the production form at narrow widths', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(story('feedback-classificationform--all-topics'))
  const topics = page.getByRole('group', { name: 'What is this about?', exact: true })
  const groups = topics.getByRole('button')
  await expect(groups.last()).toHaveAccessibleName('Studio and services')
  for (const group of await groups.all()) {
    await expect(group).toHaveAttribute('aria-expanded', 'false')
    await group.click()
  }
  await expect(topics.getByRole('radio')).toHaveCount(gameTopics.length)
  await page.getByRole('radio', { name: 'Something seems broken', exact: true }).check()
  for (const topic of gameTopics) {
    const fields = {
      text: topic.fields.filter((field) => field.kind === 'text').map((field) => field.label),
      names: topic.fields.find((field) => field.kind === 'names')?.label,
      choices: topic.fields.filter((field) => field.kind === 'choice').map((field) => field.label),
    }
    const choice = topics.getByRole('radio', { name: topic.name, exact: true })
    await choice.check()
    await expect(choice).toBeChecked()
    for (const label of fields.text ?? []) {
      await expect(
        page.getByRole('textbox', { name: `${label} (optional)`, exact: true }),
      ).toBeVisible()
    }
    if (fields.names) {
      await page
        .getByRole('button', { name: `Add ${fields.names.toLowerCase()}`, exact: true })
        .click()
      await expect(
        page.getByRole('textbox', { name: `${fields.names} 1`, exact: true }),
      ).toBeVisible()
    }
    await expect(page.getByRole('textbox')).toHaveCount(
      1 + (fields.text?.length ?? 0) + Number(Boolean(fields.names)),
    )
    await expect(page.getByRole('combobox')).toHaveCount(fields.choices.length)
    for (const label of fields.choices) {
      await expect(
        page.getByRole('combobox', { name: `${label} (optional)`, exact: true }),
      ).toBeVisible()
    }
    await expect(page.locator('details')).toHaveCount(0)
    await expect(page.getByText('Add more details (optional)', { exact: true })).toHaveCount(0)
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

test('pending choice text blocks classification changes and committed classes survive compatible topics', async ({
  page,
}) => {
  await page.goto(story('feedback-classificationform--populated'))
  const classes = page.getByRole('combobox', {
    name: 'Class or class combination (optional)',
    exact: true,
  })
  const topic = page.getByRole('radio', { name: 'Items and equipment', exact: true })
  const intent = page.getByRole('radio', { name: 'Adjust something', exact: true })
  await classes.fill('Invented class')
  await classes.press('Tab')
  await expect(classes).toHaveValue('Invented class')
  await expect(topic).toBeDisabled()
  await expect(intent).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Remove Druid', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Wizard', exact: true })).toBeVisible()
  await classes.clear()
  await expect(topic).toBeEnabled()
  await expect(intent).toBeEnabled()
  await intent.check()
  await expect(intent).toBeChecked()
  // The incompatible spell name is discarded, but the shared class field survives.
  await topic.click()
  await expect(page.getByRole('alert')).toContainText('Spell or ability names')
  await expect(page.getByRole('alert')).not.toContainText('Class or class combination')
  await page.getByRole('button', { name: 'Discard affected details', exact: true }).click()
  await expect(topic).toBeChecked()
  await expect(
    page.getByRole('combobox', { name: 'Relevant class or build (optional)' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Druid', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Wizard', exact: true })).toBeVisible()
})
