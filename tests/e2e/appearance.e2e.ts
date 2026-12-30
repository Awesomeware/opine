import { expect, test } from '@playwright/test'

test('appearance follows the system, supports overrides, and remembers the choice', async ({
  page,
  context,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/feedback')
  const select = page.getByLabel('Appearance', { exact: true })
  const root = page.locator('html')
  await expect(select).toHaveValue('system')
  const darkBackground = await root.evaluate((element) => getComputedStyle(element).backgroundColor)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(root).not.toHaveCSS('background-color', darkBackground)
  const lightBackground = await root.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  )
  await select.focus()
  await select.press('End')
  await select.press('Enter')
  await expect(select).toHaveValue('dark')
  await expect(root).toHaveCSS('background-color', darkBackground)
  const cookie = (await context.cookies()).find((entry) => entry.name === 'opine-appearance')!
  expect(cookie.value).toBe('dark')
  expect(cookie.path).toBe('/')
  expect(cookie.sameSite).toBe('Lax')
  expect(cookie.httpOnly).toBe(false)
  expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 86400)
  await page.reload()
  await expect(select).toHaveValue('dark')
  await expect(root).toHaveCSS('background-color', darkBackground)
  await page.getByRole('link', { name: 'Community rules', exact: true }).click()
  await expect(select).toHaveValue('dark')
  await select.selectOption('light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(root).toHaveCSS('background-color', lightBackground)
  await select.selectOption('system')
  await expect(root).toHaveCSS('background-color', darkBackground)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(root).toHaveCSS('background-color', lightBackground)
  await page.goto('/feedback')
  for (const mode of ['light', 'dark'] as const) {
    await select.selectOption(mode)
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await page.screenshot({
      path: testInfo.outputPath(`appearance-${mode}-mobile.png`),
      fullPage: true,
    })
  }
})

test('stored appearance is applied before the SPA loads and invalid values fall back to System', async ({
  page,
  context,
  baseURL,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.route('**/_nuxt/**', (route) =>
    route.request().resourceType() === 'script' ? route.abort() : route.continue(),
  )
  for (const value of ['dark', 'light', 'invalid', '%invalid']) {
    await context.addCookies([{ name: 'opine-appearance', value, url: baseURL! }])
    await page.goto('/feedback', { waitUntil: 'domcontentloaded' })
    const expected = value === 'dark' || value === 'light' ? value : 'system'
    await expect(page.locator('html')).toHaveAttribute('data-appearance', expected)
    await expect(page.locator('html')).toHaveCSS(
      'color-scheme',
      expected === 'system' ? 'light dark' : expected,
    )
    await expect(page.getByLabel('Appearance', { exact: true })).toHaveCount(0)
  }
})

test('appearance remains usable when cookie access is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'cookie', {
      get() {
        throw new Error('Cookie access blocked')
      },
      set() {
        throw new Error('Cookie access blocked')
      },
      configurable: true,
    })
  })
  await page.goto('/')
  await expect(page).toHaveURL('/about')
  await page.getByRole('link', { name: 'Explore community feedback' }).click()
  await expect(page).toHaveURL('/feedback')
  const select = page.getByLabel('Appearance', { exact: true })
  await expect(select).toHaveValue('system')
  await select.selectOption('dark')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await select.selectOption('light')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
})
