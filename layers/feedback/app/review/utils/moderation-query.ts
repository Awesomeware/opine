import { moderationActionOptions } from './moderation-labels.ts'

export type ModerationView = {
  tab: 'users' | 'feedback' | 'events'
  days: '' | '7' | '30'
  showDeleted: boolean
  userQuery: string
  restriction: 'all' | 'none' | 'timeout' | 'ban'
  userSort: 'actions' | 'timeouts' | 'bans'
  feedbackQuery: string
  userOffset: number
  feedbackOffset: number
  postId: string
  targetUserId: string
  action: string
  cursor: string
  direction: 'next' | 'previous'
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function scalar(query: Record<string, unknown>, key: string) {
  return typeof query[key] === 'string' ? query[key] : ''
}
function text(value: string) {
  return value.length <= 200 && !value.includes('\0') ? value.trim() : ''
}
function offset(value: string) {
  return /^\d+$/.test(value) && Number(value) <= 1_000_000 && Number(value) % 25 === 0
    ? Number(value)
    : 0
}
/** Matches the server's timestamp/UUID cursor validation without importing server code. */
function validCursor(value: string) {
  if (!value || value.length > 256 || !/^[A-Za-z0-9_-]+$/.test(value)) return false
  try {
    const decoded: unknown = JSON.parse(atob(value.replaceAll('-', '+').replaceAll('_', '/')))
    if (!decoded || typeof decoded !== 'object' || !('id' in decoded) || !('createdAt' in decoded))
      return false
    const { id, createdAt } = decoded
    return (
      typeof id === 'string' &&
      uuid.test(id) &&
      typeof createdAt === 'string' &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(createdAt) &&
      !createdAt.startsWith('0000-') &&
      new Date(createdAt).toISOString() === createdAt
    )
  } catch {
    return false
  }
}

export function parseModerationQuery(query: Record<string, unknown>): ModerationView {
  const tab = scalar(query, 'tab')
  const days = scalar(query, 'days')
  const restriction = scalar(query, 'restriction')
  const sort = scalar(query, 'userSort')
  const postId = scalar(query, 'postId')
  const action = scalar(query, 'action')
  const cursor = scalar(query, 'cursor')
  const direction = scalar(query, 'direction')
  const validPage =
    validCursor(cursor) &&
    (query.direction === undefined || direction === 'next' || direction === 'previous')
  return {
    tab: tab === 'feedback' || tab === 'events' ? tab : 'users',
    days: days === '7' || days === '30' ? days : '',
    showDeleted: scalar(query, 'showDeleted') === 'true',
    userQuery: text(scalar(query, 'userQuery')),
    restriction:
      restriction === 'none' || restriction === 'timeout' || restriction === 'ban'
        ? restriction
        : 'all',
    userSort: sort === 'timeouts' || sort === 'bans' ? sort : 'actions',
    feedbackQuery: text(scalar(query, 'feedbackQuery')),
    userOffset: offset(scalar(query, 'userOffset')),
    feedbackOffset: offset(scalar(query, 'feedbackOffset')),
    postId: uuid.test(postId) ? postId : '',
    targetUserId: text(scalar(query, 'targetUserId')),
    action: moderationActionOptions.some(([key]) => key === action) ? action : '',
    cursor: validPage ? cursor : '',
    direction: validPage && direction === 'previous' ? 'previous' : 'next',
  }
}

/** Default values are deliberately absent from copied links and browser history. */
export function serializeModerationQuery(view: ModerationView): Record<string, string> {
  const query: Record<string, string> = {}
  if (view.tab !== 'users') query.tab = view.tab
  if (view.days) query.days = view.days
  if (view.showDeleted) query.showDeleted = 'true'
  if (view.userQuery) query.userQuery = view.userQuery
  if (view.restriction !== 'all') query.restriction = view.restriction
  if (view.userSort !== 'actions') query.userSort = view.userSort
  if (view.feedbackQuery) query.feedbackQuery = view.feedbackQuery
  if (view.userOffset) query.userOffset = String(view.userOffset)
  if (view.feedbackOffset) query.feedbackOffset = String(view.feedbackOffset)
  if (view.postId) query.postId = view.postId
  if (view.targetUserId) query.targetUserId = view.targetUserId
  if (view.action) query.action = view.action
  if (view.cursor) {
    query.cursor = view.cursor
    if (view.direction === 'previous') query.direction = 'previous'
  }
  return query
}

export function moderationQueryKey(query: Record<string, unknown>) {
  return JSON.stringify(Object.entries(query).sort(([a], [b]) => a.localeCompare(b)))
}
