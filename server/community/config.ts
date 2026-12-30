import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import MarkdownIt from 'markdown-it'
import type { CommunitySettings } from '../../shared/community.ts'

// Only operator-owned rules use Markdown; raw HTML and unsafe links stay disabled.
const markdown = new MarkdownIt({ html: false })
let community: CommunitySettings | undefined

/** One configuration snapshot per server process, independent of the application build. */
export function getCommunity() {
  community ??= readCommunity(resolve('config'))
  return community
}

export function readCommunity(directory: string): CommunitySettings {
  // These two small installation files are read before requests are served.
  const settingsText = readFileSync(join(directory, 'community.json'), 'utf8')
  const rules = readFileSync(join(directory, 'rules.md'), 'utf8')
  let settings: unknown
  try {
    settings = JSON.parse(settingsText)
  } catch {
    throw new Error('config/community.json must contain valid JSON.')
  }
  if (
    !settings ||
    typeof settings !== 'object' ||
    !('name' in settings) ||
    typeof settings.name !== 'string' ||
    !settings.name.trim()
  ) {
    throw new Error('config/community.json requires a nonempty name string.')
  }

  const configured = settings as Record<string, unknown>
  function publicUrl(key: 'url' | 'supportUrl' | 'reportUrl') {
    const raw = key in configured ? configured[key] : ''
    if (typeof raw !== 'string') throw new Error(`config/community.json ${key} must be a string.`)
    if (!raw.trim()) return ''
    try {
      const parsed = new URL(raw.trim())
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
        throw new Error('Unsupported URL')
      }
      return parsed.href
    } catch {
      throw new Error(
        `config/community.json ${key} must be an HTTP(S) address without credentials.`,
      )
    }
  }

  const footerDisclaimer = 'footerDisclaimer' in settings ? settings.footerDisclaimer : ''
  if (typeof footerDisclaimer !== 'string')
    throw new Error('config/community.json footerDisclaimer must be a string.')

  const statisticsPublic = 'statisticsPublic' in settings ? settings.statisticsPublic : true
  if (typeof statisticsPublic !== 'boolean') {
    throw new Error('config/community.json statisticsPublic must be a boolean.')
  }

  if (!rules.trim()) throw new Error('config/rules.md must contain community rules.')

  return {
    statisticsPublic,
    name: settings.name.trim(),
    url: publicUrl('url'),
    supportUrl: publicUrl('supportUrl'),
    reportUrl: publicUrl('reportUrl'),
    footerDisclaimer: footerDisclaimer.trim(),
    rulesHtml: markdown.render(rules),
  }
}
