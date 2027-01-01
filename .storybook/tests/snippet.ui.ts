import { storyUrl } from '../test-input'
import { expect, test } from '@playwright/test'

test('snippets preserve separate lines without blank gaps and stop after three lines', async ({
  page,
}) => {
  const text =
    'Original post: https://example.com/feedback\r\n\r\n \t\r\nCopied with attribution.\n\nThe feedback starts here.\nMore detail is available in the full post.'
  await page.goto(storyUrl('ui-snippetpresentation--multiline', { text }))
  const snippet = page.locator('.snippet-presentation')
  await expect(snippet).toBeVisible()
  expect(await snippet.textContent()).toBe(
    'Original post: https://example.com/feedback\nCopied with attribution.\nThe feedback starts here.\nMore detail is available in the full post.',
  )
  const layout = await snippet.evaluate((element) => {
    const text = element.firstChild!
    const content = text.textContent!
    const tops = content.split('\n').map((line, index, lines) => {
      const start = lines.slice(0, index).reduce((sum, previous) => sum + previous.length + 1, 0)
      const range = document.createRange()
      range.setStart(text, start)
      range.setEnd(text, start + line.length)
      return range.getBoundingClientRect().top
    })
    return { tops, height: element.getBoundingClientRect().height }
  })
  const lineHeight = layout.tops[1]! - layout.tops[0]!
  expect(lineHeight).toBeGreaterThan(0)
  expect(layout.tops[2]! - layout.tops[1]!).toBeCloseTo(lineHeight, 0)
  expect(layout.height).toBeCloseTo(lineHeight * 3, 0)

  await page.setViewportSize({ width: 375, height: 700 })
  await page.goto('/iframe.html?id=ui-snippetpresentation--long-link&viewMode=story')
  await expect(snippet).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})
