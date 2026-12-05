import { fields, type Validation } from '../input.ts'
import { feedbackIntents } from '../posts/classification.ts'
import { subjectTypes, type AnalyticsFilters } from './contracts.ts'
import { analyticsPeriods } from './periods.ts'

// Use the same whitespace alphabet in JavaScript and PostgreSQL.
export const subjectWhitespacePattern =
  '[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+'

export function normalizeSubject(value: string) {
  return value.replace(new RegExp(subjectWhitespacePattern, 'g'), ' ').trim().toLowerCase()
}

export function validateAnalyticsInput(
  query: unknown,
  now = new Date(),
): Validation<AnalyticsFilters> {
  const value = fields(query, [
    'days',
    'period',
    'subjectType',
    'subject',
    'q',
    'intent',
    'bucket',
    'page',
  ])
  const invalid = (message: string): Validation<AnalyticsFilters> => ({
    success: false,
    fieldErrors: { filters: message },
  })
  if (!value) return invalid('Invalid dashboard filters.')
  if (Object.values(value).some((entry) => typeof entry !== 'string')) {
    return invalid('Dashboard filters must each have a single value.')
  }
  const days = value.days ?? '30'
  const period = value.period ?? 'week'
  if (days !== '7' && days !== '30')
    return invalid('Choose the last 7 days or last month (30 days).')
  if (period !== 'week' && period !== 'month') return invalid('Choose weekly or monthly reports.')
  const page = value.page ?? '1'
  if (typeof page !== 'string' || !/^[1-9]\d{0,8}$/.test(page)) {
    return invalid('Invalid results page.')
  }
  const data: AnalyticsFilters = { days: days === '7' ? 7 : 30, period, page: Number(page) }
  for (const key of ['q', 'subject'] as const) {
    const entry = value[key]
    if (typeof entry === 'string') {
      if (entry.length > 200 || entry.includes('\0'))
        return invalid('Use at most 200 characters without null characters.')
      const text = key === 'subject' ? normalizeSubject(entry) : entry.trim()
      if (text) data[key] = text
    }
  }
  if (value.subjectType !== undefined) {
    const subjectType = subjectTypes.find((type) => type === value.subjectType)
    if (!subjectType) return invalid('Invalid subject type.')
    data.subjectType = subjectType
  }
  if (Boolean(data.subjectType) !== Boolean(data.subject))
    return invalid('Choose a subject and its type together.')
  if (data.subject && data.q) return invalid('Choose a named subject or text search, not both.')
  if (value.intent !== undefined) {
    const intent = feedbackIntents.find((option) => option.value === value.intent)
    if (!intent) return invalid('Invalid feedback intent.')
    data.intent = intent.value
  }
  if (value.bucket !== undefined) {
    const bucket = analyticsPeriods(data.days, data.period, now).buckets.find(
      (entry) => entry.start === value.bucket,
    )
    if (!bucket)
      return invalid('This period is outside the selected date range. Clear the period filter.')
    data.bucket = bucket.start
  }
  return { success: true, data }
}
