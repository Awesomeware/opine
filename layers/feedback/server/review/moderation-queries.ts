import { isUuid } from '../../shared/input.ts'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { getDatabase } from '../../../../server/db/index.ts'
import { eventLog } from '../../../../server/events/schema.ts'
import {
  cursorCondition,
  cursorFor,
  parsePaginationInput,
  type PageCursor,
} from '../../../../server/pagination.ts'
import { user, userRole } from '../../../auth/server/schema.ts'
import { feedbackPost } from '../schema.ts'
import type { ModerationOverview } from '../../shared/review/moderation-contracts.ts'

export const moderationEventTypes = [
  'post.locked',
  'post.unlocked',
  'post.archived',
  'comment.archived',
  'reaction.archived',
  'official_response.archived',
  'user.timed_out',
  'user.timeout_changed',
  'user.timeout_removed',
  'user.banned',
  'user.unbanned',
  'user.contributions_hidden',
] as const
export type ModerationQuery = {
  showDeleted: boolean
  days?: number
  postId?: string
  targetUserId?: string
  action?: string
  cursor?: PageCursor
  direction: 'next' | 'previous'
  limit: number
  feedbackOffset: number
  userOffset: number
  userQuery: string
  restriction: 'all' | 'none' | 'timeout' | 'ban'
  userSort: 'actions' | 'timeouts' | 'bans'
  feedbackQuery: string
}
export function parseModerationQuery(input: unknown): ModerationQuery {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Invalid moderation filters.')
  const query = input as Record<string, unknown>
  const allowed = [
    'showDeleted',
    'days',
    'postId',
    'targetUserId',
    'action',
    'cursor',
    'direction',
    'limit',
    'feedbackOffset',
    'userOffset',
    'userQuery',
    'restriction',
    'userSort',
    'feedbackQuery',
  ]
  if (
    Object.entries(query).some(
      ([key, value]) => !allowed.includes(key) || typeof value !== 'string',
    )
  )
    throw new Error('Invalid moderation filters.')
  if (query.showDeleted !== undefined && !['true', 'false'].includes(String(query.showDeleted)))
    throw new Error('Invalid deleted visibility.')
  if (query.days !== undefined && !['7', '30'].includes(String(query.days)))
    throw new Error('Choose a supported date range.')
  if (query.postId !== undefined && !isUuid(query.postId))
    throw new Error('Invalid feedback reference.')
  if (
    query.targetUserId !== undefined &&
    (!query.targetUserId || String(query.targetUserId).length > 200)
  )
    throw new Error('Invalid account reference.')
  if (
    query.action !== undefined &&
    !moderationEventTypes.includes(query.action as (typeof moderationEventTypes)[number])
  )
    throw new Error('Invalid action filter.')
  if (
    query.restriction !== undefined &&
    !['all', 'none', 'timeout', 'ban'].includes(String(query.restriction))
  )
    throw new Error('Invalid restriction filter.')
  if (
    query.userSort !== undefined &&
    !['actions', 'timeouts', 'bans'].includes(String(query.userSort))
  )
    throw new Error('Invalid user ranking.')
  if (query.direction !== undefined && !['next', 'previous'].includes(String(query.direction)))
    throw new Error('Invalid event page direction.')
  const pagination = parsePaginationInput({
    ...(query.cursor ? { cursor: query.cursor } : {}),
    ...(query.limit ? { limit: query.limit } : {}),
  })
  if (query.direction === 'previous' && !pagination.cursor)
    throw new Error('A previous event page requires a cursor.')
  const search = (value: unknown) => {
    const text = typeof value === 'string' ? value.trim() : ''
    if (text.length > 200 || text.includes('\0'))
      throw new Error('Search must be at most 200 characters.')
    return text
  }
  const offset = (value: unknown) => {
    if (value === undefined) return 0
    if (!/^\d+$/.test(String(value)) || Number(value) > 1000000)
      throw new Error('Invalid page offset.')
    return Number(value)
  }
  return {
    showDeleted: query.showDeleted === 'true',
    days: query.days ? Number(query.days) : undefined,
    postId: query.postId as string | undefined,
    targetUserId: query.targetUserId as string | undefined,
    action: query.action as string | undefined,
    ...pagination,
    direction: (query.direction ?? 'next') as ModerationQuery['direction'],
    feedbackOffset: offset(query.feedbackOffset),
    userOffset: offset(query.userOffset),
    userQuery: search(query.userQuery),
    restriction: (query.restriction ?? 'all') as ModerationQuery['restriction'],
    userSort: (query.userSort ?? 'actions') as ModerationQuery['userSort'],
    feedbackQuery: search(query.feedbackQuery),
  }
}
function eventFilter(query: ModerationQuery) {
  return and(
    inArray(eventLog.eventType, [...moderationEventTypes]),
    query.days
      ? sql`${eventLog.createdAt} >= ${new Date(Date.now() - query.days * 86400000)}`
      : undefined,
    query.postId ? sql`${eventLog.details}->>'postId' = ${query.postId}` : undefined,
    query.targetUserId ? eq(eventLog.targetUserId, query.targetUserId) : undefined,
    query.action ? eq(eventLog.eventType, query.action) : undefined,
  )
}
export async function listModerationEvents(query: ModerationQuery) {
  const previous = query.direction === 'previous'
  const order = previous ? asc : desc
  const actor = alias(user, 'moderation_actor')
  const target = alias(user, 'moderation_target')
  const rows = await getDatabase()
    .select({
      id: eventLog.id,
      createdAt: eventLog.createdAt,
      eventType: eventLog.eventType,
      details: eventLog.details,
      actor: { id: actor.id, name: actor.name },
      target: { id: target.id, name: target.name },
      post: {
        id: feedbackPost.id,
        title: feedbackPost.title,
        publicId: feedbackPost.publicId,
        archivedAt: feedbackPost.archivedAt,
      },
    })
    .from(eventLog)
    .leftJoin(actor, eq(actor.id, eventLog.actorId))
    .leftJoin(target, eq(target.id, eventLog.targetUserId))
    .leftJoin(
      feedbackPost,
      and(
        sql`${feedbackPost.id}::text = ${eventLog.details}->>'postId'`,
        query.showDeleted ? undefined : sql`${feedbackPost.archivedAt} is null`,
      ),
    )
    .where(
      and(eventFilter(query), cursorCondition(eventLog, query.cursor, previous ? 'asc' : 'desc')),
    )
    .orderBy(order(eventLog.createdAt), order(eventLog.id))
    .limit(query.limit + 1)
  // Trim the sentinel in query order before reversing the nearest newer page.
  const items = rows.slice(0, query.limit)
  if (previous) items.reverse()
  const hasMore = rows.length > query.limit
  return {
    previousCursor: cursorFor(items[0], previous ? hasMore : Boolean(query.cursor)),
    nextCursor: cursorFor(items.at(-1), previous ? Boolean(query.cursor) : hasMore),
    items: items.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      post: row.post
        ? {
            id: row.post.id,
            title: row.post.title,
            publicId: row.post.publicId,
            archived: Boolean(row.post.archivedAt),
          }
        : null,
      details: Object.fromEntries(
        Object.entries(row.details).filter(([key]) =>
          [
            'note',
            'interventionId',
            'targetUserId',
            'postId',
            'commentId',
            'responseId',
            'from',
            'to',
            'expiresAt',
            'hidden',
          ].includes(key),
        ),
      ),
    })),
  }
}

export async function getModerationOverview(query: ModerationQuery): Promise<ModerationOverview> {
  return getDatabase().transaction(
    async (transaction) => {
      const filter = eventFilter(query)
      const counted = and(filter, sql`${eventLog.eventType} <> 'user.contributions_hidden'`)
      const [total] = await transaction
        .select({ count: sql<number>`count(*)::int` })
        .from(eventLog)
        .where(counted)
      const feedbackRows = await transaction
        .select({
          postId: sql<string>`${eventLog.details}->>'postId'`,
          title: feedbackPost.title,
          publicId: feedbackPost.publicId,
          archivedAt: feedbackPost.archivedAt,
          count: sql<number>`count(*)::int`,
        })
        .from(eventLog)
        .innerJoin(
          feedbackPost,
          and(
            sql`${feedbackPost.id}::text = ${eventLog.details}->>'postId'`,
            query.showDeleted ? undefined : sql`${feedbackPost.archivedAt} is null`,
          ),
        )
        .where(
          and(
            counted,
            sql`${eventLog.details}->>'postId' is not null`,
            query.feedbackQuery
              ? sql`strpos(lower(${feedbackPost.title}), lower(${query.feedbackQuery})) > 0`
              : undefined,
          ),
        )
        .groupBy(
          sql`${eventLog.details}->>'postId'`,
          feedbackPost.title,
          feedbackPost.publicId,
          feedbackPost.archivedAt,
        )
        .orderBy(sql`count(*) desc`, sql`${eventLog.details}->>'postId' asc`)
        .limit(query.limit + 1)
        .offset(query.feedbackOffset)
      const effectiveRestriction = sql`case when r.kind = 'ban' or r.expires_at > now() then r.kind else null end`
      const userRanking =
        query.userSort === 'timeouts'
          ? sql`coalesce(a.timeouts, 0)`
          : query.userSort === 'bans'
            ? sql`coalesce(a.bans, 0)`
            : sql`coalesce(a.total, 0)`
      const restrictionFilter =
        query.restriction === 'all'
          ? sql``
          : query.restriction === 'none'
            ? sql`and ${effectiveRestriction} is null`
            : sql`and ${effectiveRestriction} = ${query.restriction}`
      const userRows = await transaction.execute<{
        userId: string
        name: string
        protected: boolean
        version: number
        kind: 'timeout' | 'ban' | null
        expiresAt: string | null
        totalActions: number
        timeoutCount: number
        banCount: number
      }>(sql`
      with actions as (
        select ${eventLog.targetUserId} as user_id, count(*)::int as total,
          count(*) filter (where ${eventLog.eventType} in ('user.timed_out', 'user.timeout_changed'))::int as timeouts,
          count(*) filter (where ${eventLog.eventType} = 'user.banned')::int as bans
        from ${eventLog} where ${counted} and ${eventLog.targetUserId} is not null group by 1
      )
      select u.id as "userId", u.name, exists(select 1 from ${userRole} where user_id = u.id) as protected,
        coalesce(r.version, 0)::int as version, ${effectiveRestriction} as kind, r.expires_at as "expiresAt", coalesce(a.total, 0)::int as "totalActions", coalesce(a.timeouts, 0)::int as "timeoutCount", coalesce(a.bans, 0)::int as "banCount"
      from ${user} u left join actions a on a.user_id = u.id left join posting_restriction r on r.user_id = u.id
      where (a.user_id is not null or r.kind = 'ban' or (r.kind = 'timeout' and r.expires_at > now()))
      ${query.targetUserId ? sql`and u.id = ${query.targetUserId}` : sql``}
      ${query.userQuery ? sql`and (strpos(lower(u.name), lower(${query.userQuery})) > 0 or strpos(lower(u.id), lower(${query.userQuery})) > 0)` : sql``}
      ${restrictionFilter}
      order by ${userRanking} desc, u.id asc limit ${query.limit + 1} offset ${query.userOffset}
    `)
      const users = userRows.rows.slice(0, query.limit).map(({ kind, expiresAt, ...row }) => ({
        ...row,
        restriction: kind
          ? { kind, expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null }
          : null,
      }))
      return {
        totalActions: total?.count ?? 0,
        feedback: feedbackRows.slice(0, query.limit).map((row) => ({
          postId: row.postId,
          title: row.title,
          publicId: row.publicId,
          archived: Boolean(row.archivedAt),
          count: row.count,
        })),
        users,
        nextFeedbackOffset:
          feedbackRows.length > query.limit ? query.feedbackOffset + query.limit : null,
        nextUserOffset: userRows.rows.length > query.limit ? query.userOffset + query.limit : null,
      }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}
