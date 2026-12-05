import { and, desc, eq, gte, isNull, lt, sql, type SQL } from 'drizzle-orm'
import { getDatabase } from '../../../../server/db/index.ts'
import { user } from '../../../auth/server/schema.ts'
import type {
  AnalyticsFilters,
  AnalyticsSubject,
  FeedbackAnalytics,
} from '../../shared/analytics/contracts.ts'
import { subjectWhitespacePattern } from '../../shared/analytics/input.ts'
import { analyticsPeriods } from '../../shared/analytics/periods.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import { matchesSearch, publicPostFields } from '../posts/queries.ts'
import { feedbackPost } from '../schema.ts'

const pageSize = 10

/** Only approved template/field pairs represent typed subjects. Never infer them from prose. */
function subjectRows(classification: SQL) {
  return sql`(
    select distinct kind as type, lower(name) as key, name
    from (
      select kind, btrim(regexp_replace(part, ${subjectWhitespacePattern}, ' ', 'g')) as name
      from (values
        ('zone', case when ${classification}->>'templateKey' in ('encounters', 'quests')
          then jsonb_build_array(${classification}->'details'->'zone') else '[]'::jsonb end),
        ('item', case when ${classification}->>'templateKey' = 'items'
          and jsonb_typeof(${classification}->'details'->'names') = 'array'
          then ${classification}->'details'->'names' else '[]'::jsonb end),
        ('ability', case when ${classification}->>'templateKey' = 'abilities'
          and jsonb_typeof(${classification}->'details'->'names') = 'array'
          then ${classification}->'details'->'names' else '[]'::jsonb end),
        ('class', case when ${classification}->>'templateKey' in ('classes', 'abilities', 'items')
          then jsonb_build_array(${classification}->'details'->'classes') else '[]'::jsonb end)
      ) as fields(kind, names)
      cross join lateral jsonb_array_elements_text(names) as entries(value)
      cross join lateral unnest(case when kind = 'class' then string_to_array(entries.value, '/') else array[entries.value] end) as parts(part)
    ) normalized
    where name <> '' and ${classification}->>'templateVersion' = '1'
  )`
}

export async function getFeedbackAnalytics(
  filters: AnalyticsFilters,
  now = new Date(),
): Promise<FeedbackAnalytics> {
  const { range, buckets } = analyticsPeriods(filters.weeks, filters.period, now)
  const bucket = filters.bucket
    ? buckets.find((entry) => entry.start === filters.bucket)
    : undefined
  if (filters.bucket && !bucket) {
    throw new FeedbackWriteError(
      400,
      'This period is outside the selected date range. Clear the period filter.',
    )
  }
  const rangeStart = new Date(`${range.start}T00:00:00.000Z`)
  const rangeEnd = new Date(`${range.end}T00:00:00.000Z`)
  const scoped = sql`with scoped as (
    select id, classification, created_at from ${feedbackPost}
    where archived_at is null and created_at >= ${rangeStart.toISOString()}::timestamptz
      and created_at < ${rangeEnd.toISOString()}::timestamptz
  ), subjects as (
    select distinct p.id, s.type, s.key, s.name, p.classification->>'intent' = 'broken' as bug
    from scoped p cross join lateral ${subjectRows(sql`p.classification`)} s
  )`
  const predicate = and(
    isNull(feedbackPost.archivedAt),
    gte(feedbackPost.createdAt, rangeStart),
    lt(feedbackPost.createdAt, rangeEnd),
    matchesSearch(filters.q),
    filters.intent ? eq(sql`${feedbackPost.classification}->>'intent'`, filters.intent) : undefined,
    filters.subject && filters.subjectType
      ? sql`exists (select 1 from ${subjectRows(sql`${feedbackPost.classification}`)} s
          where s.type = ${filters.subjectType} and s.key = ${filters.subject})`
      : undefined,
    bucket ? gte(feedbackPost.createdAt, new Date(`${bucket.start}T00:00:00.000Z`)) : undefined,
    bucket ? lt(feedbackPost.createdAt, new Date(`${bucket.end}T00:00:00.000Z`)) : undefined,
  )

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
      const counts = await db.execute<{ start: string; count: number }>(sql`${scoped}
      select to_char(greatest(
        date_trunc(${filters.period}, created_at at time zone 'UTC'),
        ${range.start}::timestamp
      ), 'YYYY-MM-DD') as start, count(*)::int as count
      from scoped where classification->>'intent' = 'broken' group by 1`)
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
