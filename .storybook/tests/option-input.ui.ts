import { storyUrl } from '../test-input'
import { expect, test } from '@playwright/test'

const story = (name: string, input: object) => storyUrl(`ui-optioninput--${name}`, input)

test('single choice commits canonical exact text, replaces and removes with focus', async ({
  page,
}) => {
  await page.goto(
    story('single', { options: ['Library', 'Library Annex', 'Museum'], modelValue: [] }),
  )
  const input = page.getByRole('combobox', { name: 'Destination', exact: true })
  await input.fill(' library ')
  await expect(page.getByTestId('pending')).toHaveText('Pending: true')
  await expect(page.getByTestId('selection')).toHaveText('[]')
  await input.press('Enter')
  await expect(page.getByTestId('selection')).toHaveText('["Library"]')
  await expect(page.getByTestId('pending')).toHaveText('Pending: false')
  await expect(page.getByTestId('submits')).toHaveText('Submits: 0')
  await input.fill('Museum')
  await input.press('Tab')
  await expect(page.getByTestId('selection')).toHaveText('["Museum"]')
  await expect(page.getByRole('button', { name: 'Next control' })).toBeFocused()
  await page.getByRole('button', { name: 'Remove Museum' }).click()
  await expect(input).toBeFocused()
  await expect(page.getByTestId('selection')).toHaveText('[]')
})

test('multiple choice navigates, prevents duplicates and enforces the limit', async ({ page }) => {
  await page.goto(
    story('multiple', {
      options: ['Library', 'Library Annex', 'Park', 'Zoo', 'library'],
      modelValue: [],
      multiple: true,
      limit: 2,
    }),
  )
  const input = page.getByRole('combobox')
  await input.focus()
  await expect(page.getByRole('option', { name: 'Library', exact: true })).toHaveCount(1)
  await input.press('ArrowDown')
  await expect(input).toHaveAttribute(
    'aria-activedescendant',
    (await page.getByRole('option', { name: 'Library', exact: true }).getAttribute('id'))!,
  )
  await input.press('ArrowDown')
  await input.press('Enter')
  await expect(page.getByTestId('selection')).toHaveText('["Library Annex"]')
  await input.fill('library annex')
  await input.press('Enter')
  await expect(page.getByTestId('selection')).toHaveText('["Library Annex"]')
  await input.fill('Park')
  await page.getByRole('option', { name: 'Park', exact: true }).click()
  await expect(input).toBeFocused()
  await expect(page.getByTestId('selection')).toHaveText('["Library Annex","Park"]')
  await input.fill('Zoo')
  await input.press('Enter')
  await expect(input).toHaveValue('Zoo')
  await expect(input).toHaveAccessibleDescription(/Choose at most 2/)
  await expect(page.getByTestId('pending')).toHaveText('Pending: true')
  await input.clear()
  await input.press('Backspace')
  await expect(page.getByTestId('selection')).toHaveText('["Library Annex"]')
  await expect(input).toBeFocused()
})

test('unknown and partial text stay pending, escape dismisses, blur commits exact only', async ({
  page,
}) => {
  await page.goto(
    story('single', { options: ['Library', 'Library Annex', 'Museum'], modelValue: [] }),
  )
  const input = page.getByRole('combobox')
  await input.fill('Unknown destination')
  await input.press('Enter')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toHaveValue('Unknown destination')
  await input.press('Escape')
  await expect(input).toHaveAttribute('aria-expanded', 'false')
  await expect(input).toHaveValue('Unknown destination')
  await page.getByRole('checkbox', { name: 'Previous control' }).click()
  await expect(page.getByTestId('pending')).toHaveText('Pending: true')
  await input.fill('Lib')
  await input.press('ArrowDown')
  await input.press('Tab')
  await expect(page.getByTestId('selection')).toHaveText('[]')
  await expect(input).toHaveValue('Lib')
  await input.fill('Library Annex')
  await page.getByRole('checkbox', { name: 'Previous control' }).click()
  await expect(page.getByTestId('selection')).toHaveText('["Library Annex"]')
  await expect(page.getByTestId('pending')).toHaveText('Pending: false')
  await input.fill(' ')
  await expect(page.getByTestId('pending')).toHaveText('Pending: true')
  await input.clear()
  await expect(page.getByTestId('pending')).toHaveText('Pending: false')
})

test('IME composition does not commit or remove selections', async ({ page }) => {
  await page.goto(
    story('multiple', {
      options: ['Library', 'Library Annex', 'Park', 'Zoo', 'library'],
      modelValue: [],
      multiple: true,
      limit: 2,
    }),
  )
  const input = page.getByRole('combobox')
  await input.fill('Library')
  await input.dispatchEvent('compositionstart')
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true })
  await expect(page.getByTestId('selection')).toHaveText('[]')
  await expect(input).toHaveValue('Library')
  await input.dispatchEvent('compositionend')
  await input.press('Enter')
  await expect(page.getByTestId('selection')).toHaveText('["Library"]')
  await input.dispatchEvent('compositionstart')
  await input.dispatchEvent('keydown', { key: 'Backspace', isComposing: true })
  await expect(page.getByTestId('selection')).toHaveText('["Library"]')
})

test('legacy and over-limit values remain visible and invalid until corrected', async ({
  page,
}) => {
  await page.goto(
    story('legacy', {
      options: ['Museum'],
      modelValue: ['Old destination', 'Museum'],
      multiple: true,
    }),
  )
  await expect(page.getByText('Old destination (unavailable)', { exact: true })).toBeVisible()
  await expect(page.getByTestId('invalid')).toHaveText('Invalid: true')
  await expect(page.getByTestId('pending')).toHaveText('Pending: false')
  await page.getByRole('button', { name: 'Remove Old destination' }).click()
  await expect(page.getByTestId('invalid')).toHaveText('Invalid: false')
  await expect(page.getByRole('combobox')).toBeFocused()
  await page.goto(
    story('over-limit', {
      options: ['Library', 'Museum'],
      modelValue: ['Library', 'Museum'],
      multiple: true,
      limit: 1,
    }),
  )
  await expect(page.getByTestId('invalid')).toHaveText('Invalid: true')
  await page.getByRole('button', { name: 'Remove Museum' }).click()
  await expect(page.getByTestId('invalid')).toHaveText('Invalid: false')
})

test('disabled, empty and narrow controls remain usable without overflow', async ({ page }) => {
  await page.goto(
    story('disabled', { options: ['Museum'], modelValue: ['Museum'], disabled: true }),
  )
  await expect(page.getByRole('combobox')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Remove Museum' })).toBeDisabled()
  await page.getByRole('combobox').dispatchEvent('keydown', { key: 'Backspace' })
  await expect(page.getByTestId('selection')).toHaveText('["Museum"]')
  await page.goto(story('empty', { options: [], modelValue: [] }))
  await page.getByRole('combobox').fill('Nothing')
  await expect(page.getByText('No matching options.')).toBeVisible()
  await page.getByRole('combobox').press('Enter')
  await expect(page.getByTestId('selection')).toHaveText('[]')
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(
    story('narrow', {
      options: ['The long riverside walking route and nature reserve'],
      modelValue: ['The long riverside walking route and nature reserve'],
    }),
  )
  await expect(page.getByRole('button', { name: /Remove The long/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('arrow navigation scrolls the active option into view', async ({ page }) => {
  await page.goto(
    story('scrollable', {
      options: Array.from({ length: 30 }, (_, index) => `Destination ${index + 1}`),
      modelValue: [],
    }),
  )
  const input = page.getByRole('combobox')
  await input.focus()
  await input.press('ArrowUp')
  await expect(page.getByRole('option', { name: 'Destination 30', exact: true })).toBeInViewport()
  await expect(input).toHaveAttribute(
    'aria-activedescendant',
    (await page.getByRole('option', { name: 'Destination 30', exact: true }).getAttribute('id'))!,
  )
  await input.press('Enter')
  await expect(page.getByTestId('selection')).toHaveText('["Destination 30"]')
})

test('suggestions do not move surrounding controls or swallow an outside click', async ({
  page,
}) => {
  await page.goto(
    story('single', { options: ['Library', 'Library Annex', 'Museum'], modelValue: [] }),
  )
  const input = page.getByRole('combobox')
  const previous = page.getByRole('checkbox', { name: 'Previous control' })
  const next = page.getByRole('button', { name: 'Next control' })
  const before = await next.boundingBox()
  await input.focus()
  await expect(page.getByRole('listbox')).toBeVisible()
  expect(await next.boundingBox()).toEqual(before)
  await previous.check()
  await expect(previous).toBeChecked()
  await expect(input).toHaveAttribute('aria-expanded', 'false')
  await input.fill('Library')
  await previous.uncheck()
  await expect(previous).not.toBeChecked()
  await expect(page.getByTestId('selection')).toHaveText('["Library"]')
  await expect(input).toHaveAttribute('aria-expanded', 'false')
})

test('removing a chip keeps exact pending text uncommitted', async ({ page }) => {
  await page.goto(
    story('single', { options: ['Library', 'Library Annex', 'Museum'], modelValue: [] }),
  )
  const input = page.getByRole('combobox')
  await input.fill('Museum')
  await input.press('Enter')
  await input.fill('Library')
  await page.getByRole('button', { name: 'Remove Museum' }).click()
  await expect(page.getByTestId('selection')).toHaveText('[]')
  await expect(input).toHaveValue('Library')
  await expect(page.getByTestId('pending')).toHaveText('Pending: true')
  await expect(input).toBeFocused()
  await input.press('Enter')
  await expect(page.getByTestId('selection')).toHaveText('["Library"]')
})

test('Enter chooses the first visible match unless arrow navigation selects another', async ({
  page,
}) => {
  for (const mode of ['single', 'multiple']) {
    await page.goto(
      story(mode, {
        options: ['Library', 'Library Annex', 'Museum'],
        modelValue: [],
        multiple: mode === 'multiple',
        limit: 2,
      }),
    )
    const input = page.getByRole('combobox')
    await input.pressSequentially('li')
    await expect(page.getByRole('option').first()).toHaveText('Library')
    await input.press('Enter')
    await expect(page.getByTestId('selection')).toHaveText('["Library"]')
    await expect(input).toHaveValue('')
    await expect(page.getByTestId('submits')).toHaveText('Submits: 0')
    await input.fill('li')
    await input.press('ArrowDown')
    await input.press('ArrowDown')
    await input.press('Enter')
    await expect(page.getByTestId('selection')).toHaveText(
      mode === 'single' ? '["Library Annex"]' : '["Library","Library Annex"]',
    )
    await input.fill('mu')
    await input.press('Escape')
    await input.press('Enter')
    await expect(input).toHaveValue('mu')
  }
})
