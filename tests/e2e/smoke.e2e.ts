import { classification } from '../../layers/feedback/tests/fixtures.ts'
import { expect, test } from '@playwright/test'
import { testCommunity } from '../helpers/community.ts'

test('renders the application with a ready database', async ({ page, request }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Community feedback', exact: true })).toBeVisible()
  await expect(page).toHaveTitle('Community feedback · Opine')

  const response = await request.get('/api/ready')
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({ status: 'ok' })
})

test('unknown API routes return JSON 404 instead of the SPA document', async ({ request }) => {
  const response = await request.get('/api/not-a-route')
  expect(response.status()).toBe(404)
  expect(response.headers()['content-type']).toContain('application/json')
  expect((await response.json()).statusMessage).toBe('API route not found.')
  expect((await request.get('/api/auth/get-session')).status()).toBe(200)
})

test('installation files configure the community and rules render Markdown safely', async ({
  page,
  request,
}) => {
  await page.goto('/feedback')
  await expect(page.getByRole('banner')).toContainText(testCommunity.name)
  const disclaimer = page.getByRole('contentinfo').locator('.footer-disclaimer')
  await expect(disclaimer).toHaveText(testCommunity.footerDisclaimer)
  await expect(disclaimer.locator('strong')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Opine home', exact: true })).toBeVisible()
  const community = page.getByRole('navigation', { name: 'Community', exact: true })
  await expect(
    community.getByRole('link', { name: `Visit ${testCommunity.name}` }),
  ).toHaveAttribute('href', testCommunity.url)
  await community.getByRole('link', { name: 'Community rules', exact: true }).click()
  await expect(page).toHaveURL('/rules')
  await expect(page).toHaveTitle(`Community rules · ${testCommunity.name} · Opine`)
  await expect(page.getByRole('heading', { name: 'Community rules', exact: true })).toBeVisible()
  const rules = page.locator('.rules-text')
  await expect(rules.getByRole('heading', { name: 'Discussion', level: 2 })).toBeVisible()
  await expect(rules.locator('strong')).toHaveText('Criticism and disagreement')
  await expect(rules.getByRole('listitem')).toHaveCount(2)
  await expect(rules.getByRole('link', { name: 'Community website' })).toHaveAttribute(
    'href',
    testCommunity.url,
  )
  await expect(rules).toContainText('<img src=x onerror="window.rulesExecuted=true">')
  await expect(rules.locator('img')).toHaveCount(0)
  await expect(rules.getByRole('link', { name: 'Unsafe link' })).toHaveCount(0)
  const response = await request.get('/api/community')
  expect(response.status()).toBe(200)
  expect(Object.keys(await response.json()).sort()).toEqual([
    'footerDisclaimer',
    'name',
    'reportUrl',
    'rulesHtml',
    'statisticsPublic',
    'supportUrl',
    'url',
  ])

  await page.reload()
  await expect(rules.getByRole('heading', { name: 'Discussion', level: 2 })).toBeVisible()
  await page.goto('/feedback/new')
  const rulesLink = page.getByRole('main').getByRole('link', { name: /community rules/i })
  const popup = page.waitForEvent('popup')
  await rulesLink.click()
  const rulesPage = await popup
  await expect(
    rulesPage.getByRole('heading', { name: 'Community rules', exact: true }),
  ).toBeVisible()
  await expect(page).toHaveURL('/feedback/new')
  await rulesPage.close()
})

test('feedback rejects oversized fixed and chunked bodies before authentication', async ({
  request,
  baseURL,
}) => {
  const oversized = await request.post('/api/feedback/posts', {
    headers: { 'content-type': 'application/json' },
    data: JSON.stringify({ description: 'x'.repeat(140 * 1024) }),
  })
  expect(oversized.status()).toBe(413)

  const { request: httpRequest } = await import('node:http')
  const chunkedStatus = await new Promise<number | undefined>((resolve, reject) => {
    const upload = httpRequest(
      `${baseURL}/api/feedback/posts`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' },
      },
      (response) => {
        response.resume()
        response.on('end', () => resolve(response.statusCode))
      },
    )
    upload.on('error', reject)
    for (let i = 0; i < 140; i++) upload.write('x'.repeat(1024))
    upload.end()
  })
  expect(chunkedStatus).toBe(413)
  const maximum = await request.post('/api/feedback/posts', {
    headers: { 'content-type': 'application/json' },
    data: `{"classification":${JSON.stringify(classification())},"title":"${'\\u754c'.repeat(200)}","description":"${'\\u754c'.repeat(10000)}"}`,
  })
  expect(maximum.status()).toBe(401)
})

test('the production process refuses missing authentication configuration at startup', async () => {
  const { spawn } = await import('node:child_process')
  const env: NodeJS.ProcessEnv = { ...process.env, NITRO_PORT: '0', PORT: '0' }
  delete env.DISCORD_CLIENT_ID
  const child = spawn(process.execPath, ['.output/server/index.mjs'], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout.on('data', (chunk) => {
    output += chunk
  })
  child.stderr.on('data', (chunk) => {
    output += chunk
  })
  const timeout = setTimeout(() => child.kill('SIGKILL'), 10000)
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      child.once('error', reject)
      child.once('exit', resolve)
    })
    expect(code).not.toBeNull()
    expect(code).not.toBe(0)
    expect(output).toContain('DISCORD_CLIENT_ID is required for authentication')
    expect(output).not.toContain('Listening on')
    expect(output).not.toContain(process.env.BETTER_AUTH_SECRET!)
  } finally {
    clearTimeout(timeout)
    child.kill('SIGKILL')
  }
})
