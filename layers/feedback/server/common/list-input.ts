import {
  isContributionType,
  type ContributionType,
} from '../../shared/discussion/contribution-types.ts'
import { parsePaginationInput, type PageCursor } from '../../../../server/pagination.ts'
import { parseReviewCursor } from '../review/queue-cursor.ts'
import { reviewQueues, reviewSorts } from '../../shared/review/private-contracts.ts'

export type ListPostsInput = {
  q?: string
  tags?: string[]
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

function parseBoolean(value: unknown, message: string) {
  if (value !== undefined && value !== 'true' && value !== 'false') {
    throw new Error(message)
  }
  return value === 'true'
}

export function parseListInput(query: unknown): ListPostsInput {
  checkQueryFields(query, ['q', 'tags', 'cursor', 'limit'], 'Invalid feedback filters.')
  const { q, tags, ...pagination } = query

  return {
    q: parseSearch(q),
    tags: 'tags' in query ? parseTags(tags) : undefined,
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
  checkQueryFields(query, ['tags', 'queue', 'sort', 'cursor', 'limit'], 'Invalid review filters.')
  const { tags, queue = 'all', sort = 'oldest', cursor, limit } = query
  if (typeof queue !== 'string' || !reviewQueues.includes(queue as (typeof reviewQueues)[number]))
    throw new Error('Invalid review queue.')
  if (typeof sort !== 'string' || !reviewSorts.includes(sort as (typeof reviewSorts)[number]))
    throw new Error('Invalid review sort.')
  return {
    tags: 'tags' in query ? parseTags(tags) : undefined,
    queue: queue as (typeof reviewQueues)[number],
    sort: sort as (typeof reviewSorts)[number],
    cursor: parseReviewCursor(cursor, sort as (typeof reviewSorts)[number]),
    limit: parsePaginationInput(limit === undefined ? {} : { limit }).limit,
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
