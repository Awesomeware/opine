import { parseFeedbackDates, type FeedbackDateFilter } from '../../shared/posts/date-filter.ts'
import { getTopic, topics as gameTopics } from '../../shared/games/index.ts'
import { feedbackIntents } from '../../shared/posts/classification.ts'
import {
  contributionTypes,
  isCommentType,
  isContributionType,
  type CommentType,
  type ContributionType,
} from '../../shared/discussion/contribution-types.ts'
import { parsePaginationInput, type PageCursor } from '../../../../server/pagination.ts'
import { parseReviewCursor } from '../review/queue-cursor.ts'
import { reviewQueues, reviewSorts } from '../../shared/review/private-contracts.ts'

export type ListPostsInput = FeedbackDateFilter & {
  q?: string
  topics?: string[]
  intents?: string[]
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

function parseTopics(value: unknown) {
  if (typeof value !== 'string') throw new Error('Invalid topics.')
  const topics = value.split(',').map((topic) => topic.trim().toLowerCase())
  if (topics.length > gameTopics.length || !topics.every((topic) => getTopic(topic)))
    throw new Error('Invalid topics.')
  return [...new Set(topics)]
}
function parseIntents(value: unknown) {
  if (typeof value !== 'string') throw new Error('Invalid intents.')
  const intents = value.split(',').map((intent) => intent.trim())
  if (
    intents.length > feedbackIntents.length ||
    intents.some((intent) => !feedbackIntents.some((option) => option.value === intent))
  )
    throw new Error('Invalid intents.')
  return [...new Set(intents)]
}

function parseBoolean(value: unknown, message: string) {
  if (value !== undefined && value !== 'true' && value !== 'false') {
    throw new Error(message)
  }
  return value === 'true'
}

export function parseListInput(query: unknown): ListPostsInput {
  checkQueryFields(
    query,
    ['q', 'topics', 'intents', 'days', 'from', 'to', 'cursor', 'limit'],
    'Invalid feedback filters.',
  )
  const { q, topics, intents, days, from, to, ...pagination } = query

  return {
    ...parseFeedbackDates({ days, from, to }),
    q: parseSearch(q),
    topics: 'topics' in query ? parseTopics(topics) : undefined,
    intents: 'intents' in query ? parseIntents(intents) : undefined,
    ...parsePaginationInput(pagination),
  }
}

function parseCommentType(value: unknown): CommentType {
  if (!isCommentType(value)) {
    throw new Error('Invalid contribution type.')
  }
  return value
}

function parseOpinionTypes(value: unknown): ContributionType[] {
  if (typeof value !== 'string') throw new Error('Invalid opinion types.')
  if (value === '') return []
  const types = value.split(',').map((type) => type.trim())
  if (types.length > contributionTypes.length || !types.every(isContributionType)) {
    throw new Error('Invalid opinion types.')
  }
  return [...new Set(types)]
}

export function parseCommentListInput(query: unknown): {
  cursor?: PageCursor
  limit: number
  type?: CommentType
  types?: ContributionType[]
} {
  checkQueryFields(query, ['cursor', 'limit', 'type', 'types'], 'Invalid discussion filters.')
  if ('type' in query && 'types' in query) throw new Error('Invalid discussion filters.')
  const { type, types, ...pagination } = query
  return {
    ...parsePaginationInput(pagination),
    ...('types' in query ? { types: parseOpinionTypes(types) } : {}),
    ...('type' in query ? { type: parseCommentType(type) } : {}),
  }
}

export function parseDiscussionListInput(query: unknown) {
  checkQueryFields(query, ['cursor', 'limit', 'type', 'types'], 'Invalid discussion filters.')
  if ('type' in query && 'types' in query) throw new Error('Invalid discussion filters.')
  const { type, types, ...pagination } = query

  return {
    ...parsePaginationInput(pagination),
    ...('types' in query ? { types: parseOpinionTypes(types) } : {}),
    ...('type' in query
      ? { type: type === 'team' ? ('team' as const) : parseCommentType(type) }
      : {}),
  }
}

export function parseReviewInput(query: unknown) {
  checkQueryFields(
    query,
    ['q', 'topics', 'intents', 'queue', 'sort', 'cursor', 'limit'],
    'Invalid review filters.',
  )
  const { q, topics, intents, queue = 'all', sort = 'oldest', cursor, limit } = query
  if (typeof queue !== 'string' || !reviewQueues.includes(queue as (typeof reviewQueues)[number]))
    throw new Error('Invalid review queue.')
  if (typeof sort !== 'string' || !reviewSorts.includes(sort as (typeof reviewSorts)[number]))
    throw new Error('Invalid review sort.')
  return {
    topics: 'topics' in query ? parseTopics(topics) : undefined,
    intents: 'intents' in query ? parseIntents(intents) : undefined,
    q: parseSearch(q),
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
