import type { AnalyticsBucket, AnalyticsFilters } from './contracts.ts'

const day = 86_400_000
const isoDate = (date: Date) => date.toISOString().slice(0, 10)
const shortDate = (date: Date) =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Rolling instants bound the query; calendar bucket dates are clipped by that same range. */
export function analyticsPeriods(
  days: AnalyticsFilters['days'],
  period: AnalyticsFilters['period'],
  now = new Date(),
) {
  const start = new Date(now.getTime() - days * day)
  const buckets: AnalyticsBucket[] = []
  let cursor = start
  while (cursor < now) {
    const calendarStart = new Date(
      Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate()),
    )
    if (period === 'week') {
      calendarStart.setUTCDate(calendarStart.getUTCDate() - ((calendarStart.getUTCDay() + 6) % 7))
    } else {
      calendarStart.setUTCDate(1)
    }
    const naturalEnd =
      period === 'week'
        ? new Date(calendarStart.getTime() + 7 * day)
        : new Date(Date.UTC(calendarStart.getUTCFullYear(), calendarStart.getUTCMonth() + 1, 1))
    const end = naturalEnd > now ? now : naturalEnd
    // Date-only bucket bounds encompass their days; SQL also applies exact range instants.
    const endDay = new Date(Math.ceil(end.getTime() / day) * day)
    buckets.push({
      start: isoDate(cursor),
      end: isoDate(endDay),
      label: `${shortDate(cursor)}–${shortDate(new Date(end.getTime() - 1))}`,
      count: 0,
      partial: cursor > calendarStart || end < naturalEnd,
    })
    cursor = end
  }
  return { range: { start: start.toISOString(), end: now.toISOString() }, buckets }
}
