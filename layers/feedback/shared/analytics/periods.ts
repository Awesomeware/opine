import type { AnalyticsBucket, AnalyticsFilters } from './contracts.ts'

const day = 86_400_000
const isoDate = (date: Date) => date.toISOString().slice(0, 10)
const shortDate = (date: Date) =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Exact range instants bound the query; custom UTC dates include their entire final day. */
export function analyticsPeriods(
  days: AnalyticsFilters['days'],
  period: AnalyticsFilters['period'],
  now = new Date(),
  dates: Pick<AnalyticsFilters, 'from' | 'to'> = {},
) {
  const start = dates.from
    ? new Date(`${dates.from}T00:00:00.000Z`)
    : new Date(now.getTime() - days * day)
  const rangeEnd = dates.to
    ? new Date(Math.min(Date.parse(`${dates.to}T00:00:00.000Z`) + day, now.getTime()))
    : now
  const buckets: AnalyticsBucket[] = []
  let cursor = start
  while (cursor < rangeEnd) {
    const calendarStart = new Date(cursor)
    calendarStart.setUTCHours(0, 0, 0, 0)
    if (period === 'week') {
      calendarStart.setUTCDate(calendarStart.getUTCDate() - ((calendarStart.getUTCDay() + 6) % 7))
    } else {
      calendarStart.setUTCDate(1)
    }
    const naturalEnd = new Date(calendarStart)
    if (period === 'week') {
      naturalEnd.setUTCDate(naturalEnd.getUTCDate() + 7)
    } else {
      naturalEnd.setUTCMonth(naturalEnd.getUTCMonth() + 1)
    }
    const end = naturalEnd > rangeEnd ? rangeEnd : naturalEnd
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
  return { range: { start: start.toISOString(), end: rangeEnd.toISOString() }, buckets }
}
