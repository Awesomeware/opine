import { expect, test } from '@playwright/test'

test('countdown crosses both downtime boundaries without reloading', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-08T13:59:59Z') })
  await page.goto('/iframe.html?id=app-kunarkbanner--default&viewMode=story')
  await expect(page.getByRole('status')).toHaveText('Are we Kunark yet?')
  await expect(page.getByRole('timer')).toHaveText('0d 00h 00m 01s')

  await page.clock.runFor(1000)
  await expect(page.getByRole('status')).toHaveText('Maybe?')
  await expect(page.getByRole('timer')).toHaveCount(0)

  await page.clock.fastForward(5 * 60 * 60 * 1000 - 1000)
  await expect(page.getByRole('status')).toHaveText('Maybe?')
  await page.clock.runFor(1000)
  await expect(page.getByRole('status')).toHaveText('Definitely! Probably?')
})

test('banner fits a narrow screen and uses the same instant in another timezone', async ({
  browser,
}) => {
  const context = await browser.newContext({
    timezoneId: 'Europe/Copenhagen',
    viewport: { width: 320, height: 640 },
  })
  const page = await context.newPage()
  await page.clock.install({ time: new Date('2026-12-07T12:00:00Z') })
  await page.goto('/iframe.html?id=app-kunarkbanner--default&viewMode=story')
  await expect(page.getByRole('timer')).toHaveText('1d 02h 00m 00s')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await context.close()
})
