import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

const story = '/iframe.html?id=ui-theme--copper-aquamarine&viewMode=story'

test('each palette defines every semantic color without depending on the other palette', () => {
  const tokens = readFileSync('layers/ui/app/assets/css/tokens.css', 'utf8')
  const required = [...tokens.matchAll(/--color-([\w-]+):/g)].map((match) => match[1]).sort()
  expect(required.length).toBeGreaterThan(30)
  for (const theme of ['light', 'dark']) {
    const palette = readFileSync(`layers/ui/app/assets/css/themes/${theme}.css`, 'utf8')
    const declarations = [...palette.matchAll(/--([\w-]+):/g)].map((match) => match[1]!)
    expect(declarations.sort()).toEqual(required.map((name) => `${theme}-color-${name}`).sort())
    for (const reference of palette.matchAll(/var\((--[\w-]+)/g)) {
      expect(declarations).toContain(reference[1]!.slice(2))
    }
  }
})

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} palette retains readable text, controls and illustrated icons`, async ({
    page,
  }) => {
    await page.goto(story)
    await page.evaluate((appearance) => {
      document.documentElement.dataset.appearance = appearance
    }, theme)
    await expect(page.locator('.ui-brand')).toBeVisible()
    const contrasts = await page.evaluate(() => {
      const probe = document.createElement('span')
      document.body.append(probe)

      function luminance(token: string) {
        probe.style.color = `var(--color-${token})`
        const channels = getComputedStyle(probe)
          .color.match(/[\d.]+/g)!
          .map(Number)
        const linear = channels.slice(0, 3).map((channel) => {
          const value = channel / 255
          return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
        })
        return linear[0]! * 0.2126 + linear[1]! * 0.7152 + linear[2]! * 0.0722
      }

      const pairs: [string, string, number][] = [
        ['on-action', 'action-start', 4.5],
        ['on-action', 'action-hover', 4.5],
        ['official', 'official-background', 4.5],
        ['badge-text', 'badge-background', 4.5],
        ['review-text', 'review-background', 4.5],
        ['planned-text', 'planned-background', 4.5],
      ]
      const surfaces = ['background', 'surface', 'control', 'control-hover']
      // Badges use their dedicated foreground/background pair, checked above.
      const readingSurfaces = [
        ...surfaces,
        'selected-background',
        'official-background',
        'notice-background',
      ]
      for (const background of readingSurfaces) {
        pairs.push(
          ['text-muted', background, 4.5],
          ['text', background, 4.5],
          ['error', background, 4.5],
          ['accent', background, 4.5],
          ['focus', background, 3],
        )
      }
      for (const background of surfaces) {
        pairs.push(['control-border', background, 3], ['action-border', background, 3])
      }
      for (const icon of ['lightbulb', 'book', 'experience', 'discussion', 'perspective']) {
        for (const background of [...surfaces, 'selected-background']) {
          pairs.push([`icon-${icon}`, background, 3])
        }
      }
      pairs.push(['icon-lightbulb', 'icon-lightbulb-fill', 3], ['icon-book', 'icon-book-cover', 3])

      const results = pairs.map(([foreground, background, minimum]) => {
        const first = luminance(foreground)
        const second = luminance(background)
        return {
          pair: `${foreground} on ${background}`,
          ratio: (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05),
          minimum,
        }
      })
      probe.remove()
      return results
    })

    for (const { pair, ratio, minimum } of contrasts) {
      expect(ratio, `${pair}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(minimum)
    }
  })

  test(`${theme} colors are independently customizable and reflow at both screen sizes`, async ({
    page,
  }, testInfo) => {
    await page.goto(story)
    await page.evaluate((appearance) => {
      document.documentElement.dataset.appearance = appearance
    }, theme)
    await expect(page.locator('.ui-brand')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const [name, width, height] of [
      ['desktop', 1280, 900],
      ['mobile', 375, 812],
    ] as const) {
      await page.setViewportSize({ width, height })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`${theme}-${name}.png`), fullPage: true })
    }
    const brand = page.locator('.ui-brand')
    const original = await brand.evaluate((element) => getComputedStyle(element).color)
    await page.evaluate((appearance) => {
      const inactive = appearance === 'light' ? 'dark' : 'light'
      document.documentElement.style.setProperty(`--${inactive}-color-text`, '#ff00ff')
    }, theme)
    await expect(brand).toHaveCSS('color', original)
    await page.evaluate((appearance) => {
      document.documentElement.style.setProperty(`--${appearance}-color-text`, '#123456')
    }, theme)
    await expect(brand).toHaveCSS('color', 'rgb(18, 52, 86)')
  })
}
