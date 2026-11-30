import { expect, test } from '@playwright/test'

const story = (id: string) => `/iframe.html?id=${id}&viewMode=story`

test('menu keyboard navigation, disabled items, selection and focus return', async ({ page }) => {
  await page.goto(story('ui-menu--default'))
  const trigger = page.getByRole('button', { name: 'Item actions' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  const disabled = page.getByRole('menuitem', { name: 'Duplicate' })
  await expect(disabled).toBeFocused()
  await expect(disabled).toBeDisabled()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Selected: None')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused()
  await page.keyboard.press('a')
  await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toHaveText('Selected: Archive')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeFocused()
  await page.keyboard.press('Home')
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
})

test('menu dismissal preserves normal Tab order and outside focus', async ({ page }) => {
  await page.goto(story('ui-menu--default'))
  const trigger = page.getByRole('button', { name: 'Item actions' })
  await trigger.click()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'After menu' })).toBeFocused()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await trigger.click()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('button', { name: 'Before menu' })).toBeFocused()
  await trigger.click()
  await page.getByRole('button', { name: 'After menu' }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'After menu' })).toBeFocused()
  await trigger.click()
  await page.getByRole('status').click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('custom menu trigger composes with Button and lets selection move focus', async ({ page }) => {
  await page.goto(story('ui-menu--custom-trigger'))
  const trigger = page.getByRole('button', { name: 'Choose action' })
  await trigger.focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menu')).toHaveAccessibleName('Choose action')
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Selected: Edit')
  await expect(page.getByRole('button', { name: 'Editor target' })).toBeFocused()
})

test('menu stays within a narrow viewport and escapes clipping containers', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 })
  await page.goto(story('ui-menu--viewport-edge'))
  await page.getByRole('button', { name: 'Edge actions' }).click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  const bounds = await menu.boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.y).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(480)
  await page.getByRole('menuitem', { name: 'Remove item' }).click()
  await expect(menu).toHaveCount(0)
})

test('empty menus remain dismissible and independent menus do not stay open together', async ({
  page,
}) => {
  await page.goto(story('ui-menu--empty'))
  const empty = page.getByRole('button', { name: 'Empty actions' })
  await empty.click()
  await expect(page.getByRole('menu')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(empty).toBeFocused()
  await page.goto(story('ui-menu--independent-menus'))
  await page.getByRole('button', { name: 'First item actions' }).click()
  await page.getByRole('button', { name: 'Second item actions' }).click()
  await expect(page.getByRole('menu')).toHaveCount(1)
  await expect(page.getByRole('menu')).toHaveAccessibleName('Second item actions')
})

test('row checkboxes have hidden accessible names and native mixed-state behavior', async ({
  page,
}) => {
  await page.goto(story('ui-checkbox--hidden-label'))
  const checkbox = page.getByRole('checkbox', {
    name: 'Select: Preview gear effects before upgrading',
  })
  await checkbox.focus()
  await page.keyboard.press('Space')
  await expect(checkbox).toBeChecked()
  await page.goto(story('ui-checkbox--indeterminate'))
  const all = page.getByRole('checkbox', { name: 'Select all shown' })
  await expect(all).toBeChecked({ indeterminate: true })
  await all.click()
  await expect(all).toBeChecked()
  await expect(all).not.toBeChecked({ indeterminate: true })
  await page.goto(story('ui-checkbox--disabled'))
  await expect(page.getByRole('checkbox')).toBeDisabled()
})

test('list rows compose selection and action menus without becoming interactive containers', async ({
  page,
}) => {
  await page.goto(story('ui-listrow--default'))
  const row = page.getByRole('listitem')
  await expect(row).toHaveCount(1)
  await expect(row.getByRole('link')).toHaveAttribute('href', '#calendar')
  await row.getByRole('checkbox').check()
  await row.getByRole('button', { name: 'Actions for calendar suggestion' }).click()
  await page.getByRole('menuitem', { name: 'Mark resolved' }).click()
  await expect(row).toContainText('Resolved')
  await expect(row.getByRole('checkbox')).toBeChecked()
  await page.setViewportSize({ width: 320, height: 640 })
  await expect(row.getByRole('link')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})

test('list panels distinguish empty, initial loading and refreshing content', async ({ page }) => {
  await page.goto(story('ui-listpanel--empty'))
  await expect(page.getByRole('list')).toHaveCount(0)
  await page.goto(story('ui-listpanel--loading'))
  await expect(page.getByRole('region')).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByRole('status')).toBeVisible()
  await page.goto(story('ui-listpanel--refreshing'))
  await expect(page.getByRole('listitem')).not.toHaveCount(0)
  await expect(page.getByRole('status')).toBeVisible()
})

test('selection toolbar actions and clear selection are accessible at narrow widths', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(story('ui-selectiontoolbar--narrow'))
  const toolbar = page.getByRole('group', { name: 'Selection actions' })
  await toolbar.getByRole('button', { name: 'Resolve', exact: true }).click()
  await expect(page.getByText('3 items resolved.')).toBeVisible()
  await toolbar.getByRole('button', { name: 'Clear selection' }).click()
  await expect(toolbar.getByRole('status')).toHaveText('0 selected')
  await expect(toolbar.getByRole('button', { name: 'Clear selection' })).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})

test('composed list derives mixed selection, applies bulk state, and restores focus', async ({
  page,
}) => {
  await page.goto(story('ui-listpanel--composed'))
  const all = page.getByRole('checkbox', { name: 'Select all suggestions', exact: true })
  const rows = page.getByRole('listitem')
  await expect(rows).toHaveCount(3)
  await expect(page.getByRole('group', { name: 'Selection actions' })).toHaveCount(0)
  await rows.first().getByRole('checkbox').check()
  await expect(all).toBeChecked({ indeterminate: true })
  await all.click()
  for (const checkbox of await rows.getByRole('checkbox').all())
    await expect(checkbox).toBeChecked()
  const toolbar = page.getByRole('group', { name: 'Selection actions' })
  await expect(toolbar.getByRole('status')).toHaveText('3 selected')
  await toolbar.getByRole('button', { name: 'Resolve', exact: true }).click()
  for (const row of await rows.all()) await expect(row).toContainText('Resolved')
  await toolbar.getByRole('button', { name: 'Clear selection' }).click()
  await expect(toolbar).toHaveCount(0)
  await expect(all).toBeFocused()
  await expect(all).not.toBeChecked()
})
