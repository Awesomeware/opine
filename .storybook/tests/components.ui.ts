import { expect, test } from '@playwright/test'

const story = (id: string) => `/iframe.html?id=${id}&viewMode=story`

test('contribution choices update their prompt without an application server', async ({ page }) => {
  await page.goto(story('feedback-contributiontype--default'))
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  const context = page.getByRole('radio', { name: 'Context or example', exact: true })
  await context.focus()
  await page.keyboard.press('Space')
  await expect(context).toBeChecked()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Different view', exact: true })).toBeChecked()
  await page.getByRole('radio', { name: 'Same experience', exact: true }).check()
  await expect(page.getByRole('radio', { name: 'Same experience', exact: true })).toBeChecked()
  await expect(page.getByText('How does your experience support this feedback?')).toBeVisible()
  await page.getByRole('radio', { name: 'Suggestion', exact: true }).check()
  await expect(page.getByRole('radio', { name: 'Same experience', exact: true })).not.toBeChecked()
  await expect(page.getByText('What would you suggest, and how would it help?')).toBeVisible()
})

test('disabled contribution choices cannot be changed', async ({ page }) => {
  await page.goto(story('feedback-contributiontype--disabled'))
  const choices = page.getByRole('radio')
  await expect(choices).toHaveCount(4)
  for (const choice of await choices.all()) await expect(choice).toBeDisabled()
})

test('contribution errors are associated with the group and choices', async ({ page }) => {
  await page.goto(story('feedback-contributiontype--error'))
  const group = page.getByRole('group', { name: 'Opinion type' })
  await expect(group).toHaveAccessibleDescription(
    /Choose how you want to contribute.*Choose a contribution type/,
  )
  for (const choice of await page.getByRole('radio').all()) {
    await expect(choice).toHaveAttribute('aria-invalid', 'true')
    await expect(choice).toHaveAccessibleDescription(
      /Choose how you want to contribute.*Choose a contribution type/,
    )
  }
})

test('feedback text preserves line breaks and protects contributed links', async ({ page }) => {
  await page.goto(story('feedback-text--default'))
  const text = page.locator('.feedback-text')
  await expect(text).toHaveCSS('white-space', 'pre-wrap')
  expect(await text.textContent()).toBe(
    'Please make the quest tracker easier to read.\nExample: https://example.com/feedback\n<script>alert("example")</script> and javascript:alert(1) are plain text.',
  )
  await expect(text).toContainText('<script>alert("example")</script>')
  await expect(text).toContainText('javascript:alert(1)')
  await expect(text.locator('script')).toHaveCount(0)
  const link = text.getByRole('link')
  await expect(link).toHaveCount(1)
  await expect(link).toHaveAttribute('href', 'https://example.com/feedback')
  await expect(link).toHaveAttribute('rel', 'nofollow ugc noopener noreferrer')
})

test('buttons keep native keyboard activation and do not submit by default', async ({ page }) => {
  await page.goto(story('ui-button--default'))
  const button = page.getByRole('button', { name: 'Save changes' })
  await expect(button).toHaveAttribute('type', 'button')
  await button.evaluate((element) => {
    element.addEventListener('click', () => element.setAttribute('data-activated', 'true'))
  })
  await page.keyboard.press('Tab')
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('data-activated', 'true')
})

test('disabled and busy buttons communicate distinct states', async ({ page }) => {
  await page.goto(story('ui-button--disabled'))
  const button = page.getByRole('button', { name: 'Save changes' })
  await expect(button).toBeDisabled()
  await expect(button).not.toHaveAttribute('aria-busy', 'true')
  await page.goto(story('ui-button--busy'))
  await expect(button).toBeDisabled()
  await expect(button).toHaveAttribute('aria-busy', 'true')
})

test('long feedback links wrap at a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(story('feedback-text--long-content'))
  await expect(page.locator('.feedback-text')).toBeVisible()
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  expect(hasOverflow).toBe(false)
})

test('badges and notices render with shared theme styles and native semantics', async ({
  page,
}) => {
  await page.goto(story('ui-badge--default'))
  const badge = page.getByText('Under review', { exact: true })
  await expect(badge).toBeVisible()
  const badgeColor = await badge.evaluate((element) => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--color-badge-text)'
    element.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  })
  await expect(badge).toHaveCSS('color', badgeColor)
  await page.goto(story('ui-notice--default'))
  const notice = page.getByRole('alert')
  await expect(notice).toHaveText('Please check the highlighted fields.')
  const noticeBackground = await notice.evaluate((element) => {
    const probe = document.createElement('span')
    probe.style.backgroundColor = 'var(--color-notice-background)'
    element.append(probe)
    const color = getComputedStyle(probe).backgroundColor
    probe.remove()
    return color
  })
  await expect(notice).toHaveCSS('background-color', noticeBackground)
})

test('the brand keeps its accessible name while the tree mark remains decorative', async ({
  page,
}) => {
  await page.goto(story('ui-brand--default'))
  const brand = page.getByRole('img', { name: 'Opine', exact: true })
  await expect(brand).toBeVisible()
  await expect(brand).toHaveAttribute('aria-label', 'Opine')
  await expect(brand.locator('svg')).toHaveAttribute('aria-hidden', 'true')
})

test('feedback rows preserve the public link, response indicator, and long text on narrow screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(story('feedback-postrow--long-content'))
  const row = page.getByRole('article')
  await expect(row.getByRole('heading', { level: 2 })).toBeVisible()
  await expect(row.getByRole('heading').getByRole('link')).toHaveAttribute(
    'href',
    '/feedback/grouping1234',
  )
  await expect(row.getByRole('link', { name: 'Official response' })).toHaveAttribute(
    'href',
    '/feedback/grouping1234?response=response1234',
  )
  await expect(row).toContainText('Gameplay')
  await expect(row.locator('time')).toHaveAttribute('datetime', '2026-11-20T12:00:00.000Z')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})

test('official responses preserve response content and stable links', async ({ page }) => {
  const responseId = 'response1234'
  const permalink = `/feedback/grouping1234?response=response1234`
  await page.goto(story('feedback-officialresponse--default'))
  const response = page.getByRole('article')
  await expect(
    response.getByRole('heading', { name: 'Official response', exact: true }),
  ).toBeVisible()
  await expect(response).not.toContainText('Planned')
  await expect(response).not.toHaveAttribute('id')
  await expect(response.getByRole('link', { name: 'Response link', exact: true })).toHaveAttribute(
    'href',
    permalink,
  )
  await page.goto(story('feedback-officialresponse--follow-up'))
  await expect(response).toContainText('Thank you for the examples.')
  await expect(response.locator('.status-change')).toHaveCount(0)
  await expect(response).not.toContainText('Reviewing')
  await expect(response.getByRole('link', { name: 'Response link', exact: true })).toHaveAttribute(
    'href',
    permalink,
  )
  await page.goto(story('feedback-officialresponse--linked'))
  await expect(response).toHaveAttribute('id', `response-${responseId}`)
  await expect(page.locator('#response-response1234')).toContainText('Official response')
  await expect(response).toContainText('Linked official response · outside the current page')
  await expect(response.getByRole('link', { name: 'Response link', exact: true })).toHaveAttribute(
    'href',
    permalink,
  )
})

test('pill badges support decorative icons and text-only labels', async ({ page }) => {
  await page.goto(story('ui-badge--pill-with-icon'))
  const badge = page.locator('.ui-badge')
  await expect(badge).toBeVisible()
  await expect(badge).toHaveCSS('border-radius', '999px')
  await expect(badge.locator('[aria-hidden="true"]')).toHaveText('🕹️')
  await expect(badge).toMatchAriaSnapshot('- text: Gameplay')

  await page.goto(story('ui-badge--pill'))
  await expect(badge).toHaveText('Gameplay')
  await expect(badge.locator('[aria-hidden="true"]')).toHaveCount(0)
})

test('public tags render as descriptive labels rather than interactive filters', async ({
  page,
}) => {
  await page.goto(story('feedback-tags--default'))
  const tags = page.getByRole('list', { name: 'Related topics', exact: true })
  await expect(tags.getByRole('listitem')).toHaveText([/🕹️\s*Gameplay/, 'UI'])
  await expect(tags.locator('[aria-hidden="true"]')).toHaveText('🕹️')
  await expect(tags).toMatchAriaSnapshot(`
    - list "Related topics":
      - listitem: Gameplay
      - listitem: UI
  `)
  await expect(tags.getByRole('button')).toHaveCount(0)
  await expect(tags.getByRole('link')).toHaveCount(0)
})

test('shared form defaults keep native checkboxes compact and keyboard usable', async ({
  page,
}) => {
  await page.goto(story('ui-button--default'))
  await page.evaluate(() => {
    const label = document.createElement('label')
    label.innerHTML = '<input type="checkbox"> Needs follow-up'
    document.body.append(label)
  })
  const checkbox = page.getByRole('checkbox', { name: 'Needs follow-up', exact: true })
  const bounds = await checkbox.boundingBox()
  expect(bounds!.width).toBeLessThanOrEqual(24)
  expect(bounds!.height).toBeLessThanOrEqual(24)
  await checkbox.focus()
  await page.keyboard.press('Space')
  await expect(checkbox).toBeChecked()
})

test('shared typography loads real font faces and applies them to native elements', async ({
  page,
}) => {
  await page.goto(story('ui-button--default'))
  const button = page.getByRole('button', { name: 'Save changes' })
  await expect(button).toBeVisible()

  const loaded = await page.evaluate(async () => {
    const results = []
    for (const family of ['Source Sans 3', 'Source Serif 4']) {
      for (const weight of [400, 600, 700]) {
        const font = `${weight} 16px "${family}"`
        const faces = await document.fonts.load(font, 'Feedback')
        results.push({
          font,
          count: faces.length,
          loaded: faces.every((face) => face.status === 'loaded'),
          available: document.fonts.check(font, 'Feedback'),
        })
      }
    }

    const defaults = document.createElement('section')
    defaults.id = 'typography-defaults'
    defaults.innerHTML =
      '<h1>Feedback</h1><h2>Discussion</h2><input><textarea></textarea><select><option>All</option></select>'
    document.body.append(defaults)
    return results
  })

  // check() alone also succeeds for missing families that fall back to a system font.
  for (const face of loaded) {
    expect(face.count, face.font).toBeGreaterThan(0)
    expect(face.loaded, face.font).toBe(true)
    expect(face.available, face.font).toBe(true)
  }
  for (const element of [
    page.locator('body'),
    button,
    ...(await page
      .locator(
        '#typography-defaults input, #typography-defaults textarea, #typography-defaults select',
      )
      .all()),
  ]) {
    await expect(element).toHaveCSS('font-family', /^"?Source Sans 3"?(?:,|$)/)
  }
  for (const heading of await page.locator('#typography-defaults :is(h1, h2)').all()) {
    await expect(heading).toHaveCSS('font-family', /^"?Source Serif 4"?(?:,|$)/)
  }
})

test('semantic theme colors retain readable text and distinguish controls and focus', async ({
  page,
}) => {
  await page.goto(story('ui-button--primary'))
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible()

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

test('post rows place topic and intent after the excerpt', async ({ page }) => {
  await page.goto(story('feedback-postrow--default'))
  const row = page.getByRole('article')
  const labels = row.locator('.classification .labels')
  await expect(labels).toContainText('Gameplay')
  await expect(labels).toContainText('Share an experience')
  await expect(labels.locator('[aria-hidden="true"]')).toHaveText('🕹️')
  await expect(row.locator('.row-excerpt + .classification')).toBeVisible()
  await expect(row.locator('h2 + .row-excerpt')).toHaveText(
    'Forty minutes organising a group, barely an hour left to play.',
  )
})

test('filter toolbar submits native keyboard controls without navigating', async ({ page }) => {
  await page.goto(story('ui-filtertoolbar--default'))
  await page.getByLabel('Search', { exact: true }).fill('raid')
  await page.getByLabel('Status', { exact: true }).selectOption('open')
  await page.getByRole('button', { name: 'Apply filters' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Showing open matching “raid”')
  await expect(page.getByRole('button', { name: 'Apply filters' })).toBeFocused()
  await page.goto(story('ui-filtertoolbar--disabled'))
  await expect(page.getByLabel('Search', { exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Apply filters' })).toBeDisabled()
})

test('review filters explain sorting, apply explicitly and reflow at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(story('feedback-reviewfilters--all-feedback'))
  const queue = page.getByLabel('Queue', { exact: true })
  await expect(page.getByLabel('Sort', { exact: true })).toHaveAccessibleDescription(
    /member comments since the latest official response/,
  )
  await queue.selectOption('needs_action')
  await page.getByLabel('Sort', { exact: true }).selectOption('most_comments')
  await expect(page.getByRole('status')).toHaveText('Filters have not been applied.')
  await page.getByRole('button', { name: 'Apply queue filters' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Applied: needs_action.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.goto(story('feedback-reviewfilters--tags-unavailable'))
  await page.locator('summary[aria-label^="Topics:"]').click()
  await expect(page.getByRole('checkbox', { name: 'Gameplay', exact: true })).toBeDisabled()
  await expect(page.getByLabel('Queue', { exact: true })).toBeEnabled()
})

test('feedback rows distinguish locked state and give title links visible keyboard focus', async ({
  page,
}) => {
  await page.goto(story('feedback-postrow--locked'))
  const row = page.getByRole('article')
  await expect(row.getByText('Locked', { exact: true })).toBeVisible()
  await expect(row.getByRole('link', { name: 'Official response' })).toBeVisible()
  const link = row.getByRole('heading').getByRole('link')
  await link.focus()
  await expect(link).toHaveCSS('text-decoration-line', 'underline')
  await expect(link).toHaveCSS('outline-style', 'solid')
})

test('topic filters support multiple keyboard choices, clearing, and narrow reflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(story('feedback-reviewfilters--all-feedback'))
  const disclosure = page.locator('summary[aria-label^="Topics:"]')
  await disclosure.focus()
  await disclosure.press('Enter')
  const gameplay = page.getByLabel('Gameplay', { exact: true })
  const ui = page.getByLabel('UI', { exact: true })
  await gameplay.focus()
  await gameplay.press('Space')
  await ui.focus()
  await ui.press('Space')
  await expect(gameplay).toBeChecked()
  await expect(ui).toBeChecked()
  await expect(disclosure).toHaveText(/2 selected/)
  await expect(
    page.getByText('Matches any primary or related topic selected', { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Filters have not been applied.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Clear topics', exact: true }).click()
  await expect(gameplay).not.toBeChecked()
  await expect(ui).not.toBeChecked()
  await expect(disclosure).toHaveText(/All topics/)
  await expect(disclosure).toBeFocused()
  await disclosure.press('Enter')
  await page.getByLabel('Gameplay', { exact: true }).focus()
  await page.keyboard.press('Escape')
  await expect(disclosure).toBeFocused()
  await expect(page.getByLabel('Gameplay', { exact: true })).not.toBeVisible()
})

test('removing an unavailable filter selection returns keyboard focus to its summary', async ({
  page,
}) => {
  await page.goto(story('ui-multiselectfilter--unknown-selection'))
  const disclosure = page.locator('summary[aria-label^="Tags:"]')
  await disclosure.press('Enter')
  const unavailable = page.getByLabel('Unavailable option (remove)', { exact: true })
  await unavailable.focus()
  await unavailable.press('Space')
  await expect(unavailable).toHaveCount(0)
  await expect(disclosure).toHaveText(/All tags/)
  await expect(disclosure).toBeFocused()
})

test('topic names toggle their checkboxes without dismissing the dropdown', async ({ page }) => {
  await page.goto(story('feedback-reviewfilters--all-feedback'))
  const disclosure = page.locator('summary[aria-label^="Topics:"]')
  await disclosure.click()
  const gameplay = page.getByRole('checkbox', { name: 'Gameplay', exact: true })
  const name = page.locator('.choices label').filter({ hasText: 'Gameplay' })
  await name.click({ position: { x: 65, y: 15 } })
  await expect(gameplay).toBeChecked()
  await expect(gameplay).toBeVisible()
  await name.click({ position: { x: 65, y: 15 } })
  await expect(gameplay).not.toBeChecked()
  await expect(gameplay).toBeFocused()
  await expect(gameplay).toBeVisible()
  await page.getByLabel('UI', { exact: true }).check()
  await expect(page.getByLabel('UI', { exact: true })).toBeVisible()
  await page.getByLabel('Queue', { exact: true }).focus()
  await expect(gameplay).not.toBeVisible()
  await disclosure.click()
  await page.getByRole('status').click()
  await expect(gameplay).not.toBeVisible()
})

test('internal labels can be selected and cleared without implying a public status', async ({
  page,
}) => {
  await page.goto(story('feedback-reviewlabel--unlabelled'))
  const label = page.getByLabel('Internal label', { exact: true })
  await expect(label).toHaveValue('')
  await expect(page.getByText('No response', { exact: true })).toBeVisible()
  await label.focus()
  await label.selectOption('needs_action')
  await expect(label).toHaveValue('needs_action')
  await label.selectOption('resolved')
  await expect(label).toHaveValue('resolved')
  await label.selectOption('')
  await expect(label).toHaveValue('')
  await expect(label).toBeFocused()
  await page.goto(story('feedback-reviewlabel--needs-action'))
  await expect(page.getByText('12 member comments since last official response')).toBeVisible()
  await page.goto(story('feedback-reviewlabel--save-failed'))
  await page.getByLabel('Internal label', { exact: true }).selectOption('resolved')
  await expect(page.getByLabel('Internal label', { exact: true })).toHaveValue('needs_action')
  await page.goto(story('feedback-reviewlabel--saving'))
  await expect(page.getByLabel('Internal label', { exact: true })).toBeDisabled()
})

test('manager rows keep badges compact above internal controls and reflow on narrow screens', async ({
  page,
}) => {
  await page.goto(story('feedback-postrow--manager-review'))
  const badge = page.getByText('Locked', { exact: true })
  const label = page.getByLabel('Internal label', { exact: true })
  const badgeBox = await badge.boundingBox()
  const labelBox = await label.boundingBox()
  expect(badgeBox).not.toBeNull()
  expect(labelBox).not.toBeNull()
  expect(badgeBox!.height).toBeLessThan(40)
  expect(badgeBox!.y + badgeBox!.height).toBeLessThan(labelBox!.y)
  await expect(
    page.getByText('1 member comment since last official response', { exact: true }),
  ).toBeVisible()
  await page.setViewportSize({ width: 320, height: 800 })
  await expect(label).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})

test('feedback cards distinguish opinion, Discussion and reaction totals', async ({
  page,
}, testInfo) => {
  await page.goto(story('feedback-postrow--default'))
  for (const name of ['12 opinions', '7 Discussion comments', '24 thumbs up', '3 thumbs down']) {
    await expect(page.getByRole('img', { name, exact: true })).toBeVisible()
  }
  const colors = await page.locator('.row-counts').evaluate((counts) => {
    const icons = Array.from(counts.querySelectorAll('svg'))
    return {
      labels: getComputedStyle(counts).color,
      icons: icons.map((icon) => getComputedStyle(icon).color),
    }
  })
  expect(colors.icons).toHaveLength(4)
  expect(colors.icons[0]).not.toBe(colors.labels)
  expect(colors.icons[1]).not.toBe(colors.labels)
  expect(colors.icons[0]).not.toBe(colors.icons[1])
  expect(colors.icons.slice(2)).toEqual([colors.labels, colors.labels])
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.screenshot({ path: testInfo.outputPath('feedback-counts-mobile.png'), fullPage: true })
})

test('illustrated icons keep colored fills while primary action icons inherit readable text', async ({
  page,
}) => {
  await page.goto(story('ui-icon--illustrated'))
  for (const name of ['book', 'suggestion']) {
    const icon = page.locator(`.illustrated-${name}`)
    await expect(icon).toBeVisible()
    const colors = await icon.evaluate((element) => {
      const styles = getComputedStyle(element)
      return { stroke: styles.stroke, fill: styles.fill, color: styles.color }
    })
    expect(colors.fill).not.toBe('none')
    expect(colors.fill).not.toBe(colors.color)
    expect(colors.stroke).toBe(colors.color)
  }
  await page.goto(story('ui-icon--primary-action'))
  const button = page.getByRole('button')
  await expect(button).toBeVisible()
  const colors = await button.evaluate((element) => {
    const icon = element.querySelector('svg')!
    return {
      text: getComputedStyle(element).color,
      icon: getComputedStyle(icon).color,
      stroke: getComputedStyle(icon).stroke,
    }
  })
  expect(colors.icon).toBe(colors.text)
  expect(colors.stroke).toBe(colors.text)
})

test('copper aquamarine theme reflows on desktop and narrow screens', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(story('ui-theme--copper-aquamarine'))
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
    await page.screenshot({
      path: testInfo.outputPath(`copper-aquamarine-${name}.png`),
      fullPage: true,
    })
  }
})

test('inline filters keep choices visible when selecting and clearing with the keyboard', async ({
  page,
}) => {
  await page.goto(story('ui-multiselectfilter--inline'))
  const choice = page.getByRole('checkbox', { name: 'Gameplay', exact: true })
  await expect(choice).toBeVisible()
  await choice.focus()
  await choice.press('Space')
  await expect(choice).toBeChecked()
  await page.getByRole('button', { name: 'Clear tags' }).click()
  await expect(choice).not.toBeChecked()
  await expect(choice).toBeFocused()
  await expect(choice).toBeVisible()
})
