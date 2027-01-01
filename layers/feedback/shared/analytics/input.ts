import { fields, type Validation } from '../input.ts'
import { feedbackIntents } from '../posts/classification.ts'
import { subjectTypes, type AnalyticsFilters } from './contracts.ts'
import { analyticsPeriods } from './periods.ts'

import { getTopic } from '../games/index.ts'
import { subjectGroups } from './subject-config.ts'
import { normalizeSubject, splitSubjectNames } from './subject-names.ts'
export { normalizeSubject } from './subject-names.ts'

export function validateAnalyticsInput(
  query: unknown,
  now = new Date(),
): Validation<AnalyticsFilters> {
  const value = fields(query, [
    'days',
    'from',
    'to',
    'topicId',
    'period',
    'chart',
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
  if (!value) return invalid('Invalid statistics filters.')
  if (Object.values(value).some((entry) => typeof entry !== 'string')) {
    return invalid('Statistics filters must each have a single value.')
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
  if (value.from !== undefined || value.to !== undefined) {
    const validDate = (date: unknown): date is string => {
      if (typeof date !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date)) return false
      const parsed = new Date(`${date}T00:00:00.000Z`)
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
    }
    if (!validDate(value.from) || !validDate(value.to)) {
      return invalid('Choose valid start and end dates (YYYY-MM-DD).')
    }
    if (value.from > value.to || value.to > now.toISOString().slice(0, 10)) {
      return invalid('Choose an ordered date range ending no later than today (UTC).')
    }
    if ((Date.parse(value.to) - Date.parse(value.from)) / 86_400_000 + 1 > 366) {
      return invalid('Choose a date range of at most 366 days.')
    }
    data.from = value.from
    data.to = value.to
  }
  if (value.topicId !== undefined) {
    if (typeof value.topicId !== 'string' || !getTopic(value.topicId)) {
      return invalid('Choose a topic for this game.')
    }
    data.topicId = value.topicId
  }
  if (value.chart !== undefined) {
    if (value.chart !== 'bugs' && value.chart !== 'feedback') {
      return invalid('Choose bug reports or feedback.')
    }
    data.chart = value.chart
  }
  for (const key of ['q', 'subject'] as const) {
    const entry = value[key]
    if (typeof entry === 'string') {
      if (entry.length > 200 || entry.includes('\0'))
        return invalid('Use at most 200 characters without null characters.')
      if (key === 'subject') {
        const canonicalOption = subjectGroups
          .find((group) => group.id === value.subjectType)
          ?.sources.some((source) => {
            const field = getTopic(source.topicId)?.fields.find(
              (field) => field.key === source.field,
            )
            return (
              field?.kind === 'choice' &&
              field.options.some((option) => normalizeSubject(option) === normalizeSubject(entry))
            )
          })
        const names = canonicalOption ? [normalizeSubject(entry)] : splitSubjectNames(entry)
        if (names.length !== 1) return invalid('Choose exactly one named subject.')
        data.subject = names[0]
      } else if (entry.trim()) {
        data.q = entry.trim()
      }
    }
  }
  if (value.subjectType !== undefined) {
    const subjectType = subjectTypes.find((type) => type === value.subjectType)
    if (!subjectType) return invalid('Invalid subject type.')
    data.subjectType = subjectType
  }
  if (Boolean(data.subjectType) !== Boolean(data.subject))
    return invalid('Choose a subject and its type together.')
  if (value.intent !== undefined) {
    const intent = feedbackIntents.find((option) => option.value === value.intent)
    if (!intent) return invalid('Invalid feedback intent.')
    data.intent = intent.value
  }
  if (value.bucket !== undefined) {
    const bucket = analyticsPeriods(data.days, data.period, now, data).buckets.find(
      (entry) => entry.start === value.bucket,
    )
    if (!bucket)
      return invalid('This period is outside the selected date range. Clear the period filter.')
    data.bucket = bucket.start
  }
  return { success: true, data }
}
