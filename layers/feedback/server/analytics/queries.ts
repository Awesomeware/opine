import { selectedGame } from '../../shared/games/index.ts'
import { and, desc, eq, gte, isNull, lt, sql, type SQL } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import type {
  AnalyticsFilters,
  AnalyticsSubject,
  FeedbackAnalytics,
} from '../../shared/analytics/contracts.ts'
import {
  subjectWhitespacePattern,
  subjectDelimiterPattern,
} from '../../shared/analytics/subject-names.ts'
import { subjectGroups } from '../../shared/analytics/subject-config.ts'
import { analyticsPeriods } from '../../shared/analytics/periods.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { matchesGame, matchesSearch, publicPostFields } from '../posts/queries.ts'
import { feedbackPost } from '../schema.ts'

const pageSize = 10

/** Catalog options stay whole; legacy free text keeps its existing subject splitting. */
function subjectRows(classification: SQL) {
  const mappings = subjectGroups.flatMap((group) =>
    group.sources.map((source) => {
      const field = selectedGame.topics
        .find((topic) => topic.id === source.topicId)
        ?.fields.find((field) => field.key === source.field)
      const atomicOptions =
        field?.kind === 'choice' ? field.options.map((option) => option.toLowerCase()) : []
      return sql`(${group.id}, ${source.topicId}, ${source.field}, ${JSON.stringify(atomicOptions)}::jsonb)`
    }),
  )
  return sql`(
    select distinct kind as type, lower(name) as key, name
    from (
      select kind, btrim(regexp_replace(part, ${subjectWhitespacePattern}, ' ', 'g')) as name
      from (values ${sql.join(mappings, sql`, `)}) as fields(kind, topic_id, field, atomic_options)
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(${classification}->'details'->fields.field) = 'array'
          then ${classification}->'details'->fields.field
          else jsonb_build_array(${classification}->'details'->fields.field) end
      ) as entries(value)
      cross join lateral unnest(
        case when fields.atomic_options = '[]'::jsonb or fields.atomic_options ? lower(btrim(entries.value #>> '{}'))
          then array[entries.value #>> '{}']
          else string_to_array(entries.value #>> '{}', '/') end
      ) as segments(segment)
      cross join lateral unnest(
        case when fields.atomic_options ? lower(btrim(segment))
          then array[segment]
          else regexp_split_to_array(segment, ${subjectDelimiterPattern}) end
      ) as parts(part)
      where ${classification}->>'topicId' = fields.topic_id
        and ${classification}->>'gameId' = ${selectedGame.id}
        and jsonb_typeof(entries.value) = 'string'
    ) normalized
    where name <> ''
  )`
}

export async function getFeedbackAnalytics(
  filters: AnalyticsFilters,
  now = new Date(),
): Promise<FeedbackAnalytics> {
  const { range, buckets } = analyticsPeriods(filters.days, filters.period, now, filters)
  const bucket = filters.bucket
    ? buckets.find((entry) => entry.start === filters.bucket)
    : undefined
  if (filters.bucket && !bucket) {
    throw new FeedbackWriteError(
      400,
      'This period is outside the selected date range. Clear the period filter.',
    )
  }
  const rangeStart = new Date(range.start)
  const rangeEnd = new Date(range.end)
  const sharedPredicate = and(
    isNull(feedbackPost.archivedAt),
    matchesGame(),
    gte(feedbackPost.createdAt, rangeStart),
    lt(feedbackPost.createdAt, rangeEnd),
    matchesSearch(filters.q),
    filters.intent ? eq(sql`${feedbackPost.classification}->>'intent'`, filters.intent) : undefined,
    filters.topicId
      ? eq(sql`${feedbackPost.classification}->>'topicId'`, filters.topicId)
      : undefined,
    filters.subject && filters.subjectType
      ? sql`exists (select 1 from ${subjectRows(sql`${feedbackPost.classification}`)} s
          where s.type = ${filters.subjectType} and s.key = ${filters.subject})`
      : undefined,
  )
  const predicate = and(
    sharedPredicate,
    bucket && filters.chart !== 'feedback'
      ? eq(sql`${feedbackPost.classification}->>'intent'`, 'broken')
      : undefined,
    bucket ? gte(feedbackPost.createdAt, new Date(`${bucket.start}T00:00:00.000Z`)) : undefined,
    bucket ? lt(feedbackPost.createdAt, new Date(`${bucket.end}T00:00:00.000Z`)) : undefined,
  )

  const scoped = sql`with scoped as (
    select id, classification, created_at from ${feedbackPost}
    where ${sharedPredicate}
  ), subjects as (
    select distinct p.id, s.type, s.key, s.name, p.classification->>'intent' = 'broken' as bug
    from scoped p cross join lateral ${subjectRows(sql`p.classification`)} s
  )`

  // Overview, drilldown count and page must describe the same database snapshot.
  return getDatabase().transaction(
    async (db) => {
      const totals = await db.execute<{ posts: number; bugs: number; named: number }>(sql`${scoped}
      select count(*)::int as posts,
        count(*) filter (where classification->>'intent' = 'broken')::int as bugs,
        (select count(distinct id)::int from subjects) as named
      from scoped`)
      const subjects = await db.execute<AnalyticsSubject>(sql`${scoped}
      select type, key, min(name) as name, count(distinct id)::int as posts,
        count(distinct id) filter (where bug)::int as bugs
      from subjects group by type, key order by posts desc, key, type`)
      const topics = await db.execute<FeedbackAnalytics['topics'][number]>(sql`${scoped}
      select classification->>'topicId' as "topicId", count(*)::int as posts
      from scoped group by classification->>'topicId' order by posts desc, "topicId"`)
      const counts = await db.execute<{ start: string; count: number }>(sql`${scoped}
      select to_char(greatest(
        date_trunc(${filters.period}, created_at at time zone 'UTC'),
        ${range.start}::timestamp
      ), 'YYYY-MM-DD') as start, count(*)::int as count
      from scoped
      ${filters.chart === 'feedback' ? sql`` : sql`where classification->>'intent' = 'broken'`}
      group by 1`)
      const [matching] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(feedbackPost)
        .where(predicate)
      const total = matching!.count
      const page = Math.min(filters.page, Math.max(1, Math.ceil(total / pageSize)))
      const posts = await db
        .select({
          ...publicPostFields,
          excerpt: sql<string>`left(${feedbackPost.description}, 240)`,
        })
        .from(feedbackPost)
        .innerJoin(user, eq(user.id, feedbackPost.authorId))
        .where(predicate)
        .orderBy(desc(feedbackPost.createdAt), desc(feedbackPost.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize)
      const countsByStart = new Map(counts.rows.map((row) => [row.start, row.count]))
      return {
        range,
        totals: totals.rows[0]!,
        subjects: subjects.rows,
        topics: topics.rows,
        buckets: buckets.map((entry) => ({ ...entry, count: countsByStart.get(entry.start) ?? 0 })),
        results: {
          total,
          page,
          pageSize,
          posts: posts.map((post) => ({
            ...post,
            createdAt: post.createdAt.toISOString(),
            lockedAt: post.lockedAt?.toISOString() ?? null,
          })),
        },
      }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}
