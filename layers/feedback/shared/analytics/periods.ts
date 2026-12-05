import type { AnalyticsBucket, AnalyticsFilters } from './contracts.ts'

const day = 86_400_000
const isoDate = (date: Date) => date.toISOString().slice(0, 10)
const shortDate = (date: Date) =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** End dates are exclusive; periods cover complete Monday–Sunday UTC weeks. */
export function analyticsPeriods(
  weeks: AnalyticsFilters['weeks'],
  period: AnalyticsFilters['period'],
  now = new Date(),
) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7))
  const start = new Date(end.getTime() - weeks * 7 * day)
  const buckets: AnalyticsBucket[] = []
  let cursor = start
  while (cursor < end) {
    const naturalEnd =
      period === 'week'
        ? new Date(cursor.getTime() + 7 * day)
        : new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
    const bucketEnd = naturalEnd > end ? end : naturalEnd
    buckets.push({
      start: isoDate(cursor),
      end: isoDate(bucketEnd),
      label: `${shortDate(cursor)}–${shortDate(new Date(bucketEnd.getTime() - day))}`,
      count: 0,
      partial: period === 'month' && (cursor.getUTCDate() !== 1 || bucketEnd < naturalEnd),
    })
    cursor = bucketEnd
  }
  return { range: { start: isoDate(start), end: isoDate(end) }, buckets }
}
