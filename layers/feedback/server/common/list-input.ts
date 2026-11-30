import {
  isContributionType,
  type ContributionType,
} from '../../shared/discussion/contribution-types.ts'
import { parsePaginationInput, type PageCursor } from '../../../../server/pagination.ts'
import { isPostStatus, type PostStatus } from '../../shared/status.ts'

export type ListPostsInput = {
  q?: string
  tags?: string[]
  status?: PostStatus
  cursor?: PageCursor
  limit: number
}

function checkQueryFields(
  query: unknown,
  allowed: string[],
  message: string,
): asserts query is Record<string, unknown> {
  if (
    !query ||
    typeof query !== 'object' ||
    Array.isArray(query) ||
    Object.keys(query).some((key) => !allowed.includes(key))
  ) {
    throw new Error(message)
  }
}

function parseSearch(value: unknown) {
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string') {
    throw new Error('Invalid search.')
  }

  const search = value.trim()
  if (search.length > 200 || search.includes('\0')) {
    throw new Error('Invalid search.')
  }
  return search || undefined
}

function parseTags(value: unknown) {
  if (typeof value !== 'string') {
    throw new Error('Invalid tags.')
  }

  const tags = value.split(',').map((tag) => tag.trim().toLowerCase())
  if (tags.length > 100 || tags.some((tag) => !tag || tag.length > 40 || tag.includes('\0'))) {
    throw new Error('Invalid tags.')
  }
  return [...new Set(tags)]
}

function parseStatus(value: unknown) {
  if (value === undefined || value === '') {
    return undefined
  }
  if (!isPostStatus(value)) {
    throw new Error('Invalid status.')
  }
  return value
}

function parseBoolean(value: unknown, message: string) {
  if (value !== undefined && value !== 'true' && value !== 'false') {
    throw new Error(message)
  }
  return value === 'true'
}

export function parseListInput(query: unknown): ListPostsInput {
  checkQueryFields(query, ['q', 'tags', 'status', 'cursor', 'limit'], 'Invalid feedback filters.')
  const { q, tags, status, ...pagination } = query

  return {
    q: parseSearch(q),
    tags: 'tags' in query ? parseTags(tags) : undefined,
    status: parseStatus(status),
    ...parsePaginationInput(pagination),
  }
}

function parseCommentType(value: unknown): ContributionType {
  if (!isContributionType(value)) {
    throw new Error('Invalid contribution type.')
  }
  return value
}

export function parseCommentListInput(query: unknown): {
  cursor?: PageCursor
  limit: number
  type?: ContributionType
} {
  checkQueryFields(query, ['cursor', 'limit', 'type'], 'Invalid discussion filters.')
  const { type, ...pagination } = query
  return {
    ...parsePaginationInput(pagination),
    ...('type' in query ? { type: parseCommentType(type) } : {}),
  }
}

export function parseDiscussionListInput(query: unknown) {
  checkQueryFields(query, ['cursor', 'limit', 'type'], 'Invalid discussion filters.')
  const { type, ...pagination } = query

  return {
    ...parsePaginationInput(pagination),
    ...('type' in query
      ? { type: type === 'team' ? ('team' as const) : parseCommentType(type) }
      : {}),
  }
}

export function parseReviewInput(query: unknown) {
  checkQueryFields(
    query,
    ['tags', 'status', 'followUp', 'cursor', 'limit'],
    'Invalid review filters.',
  )
  const { tags, status, followUp, ...pagination } = query

  return {
    tags: 'tags' in query ? parseTags(tags) : undefined,
    status: status === 'all' ? ('all' as const) : parseStatus(status ?? 'new'),
    followUp: parseBoolean(followUp, 'Invalid review filters.'),
    ...parsePaginationInput(pagination),
  }
}

export function parseNotificationListInput(query: unknown) {
  checkQueryFields(query, ['unread', 'cursor', 'limit'], 'Invalid notification filters.')
  const { unread, ...pagination } = query

  return {
    unread: parseBoolean(unread, 'Invalid notification filters.'),
    ...parsePaginationInput(pagination),
  }
}
