export type FeedbackDateFilter = { days?: 7 | 30; from?: string; to?: string }

/** Parse public feed dates independently of Statistics access and chart filters. */
export function parseFeedbackDates(
  value: { days?: unknown; from?: unknown; to?: unknown },
  now = new Date(),
): FeedbackDateFilter {
  if (value.days !== undefined && value.days !== '7' && value.days !== '30') {
    throw new Error('Choose all time, the last 7 days or the last 30 days.')
  }
  if (value.from !== undefined || value.to !== undefined) {
    if (value.days !== undefined) throw new Error('Choose a preset or a custom date range.')
    const validDate = (date: unknown): date is string => {
      if (typeof date !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date)) return false
      const parsed = new Date(`${date}T00:00:00.000Z`)
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
    }
    if (!validDate(value.from) || !validDate(value.to)) {
      throw new Error('Choose valid start and end dates (YYYY-MM-DD).')
    }
    if (value.from > value.to || value.to > now.toISOString().slice(0, 10)) {
      throw new Error('Choose an ordered date range ending no later than today (UTC).')
    }
    if ((Date.parse(value.to) - Date.parse(value.from)) / 86_400_000 + 1 > 366) {
      throw new Error('Choose a date range of at most 366 days.')
    }
    return { from: value.from, to: value.to }
  }
  return value.days === undefined ? {} : { days: value.days === '7' ? 7 : 30 }
}

export function feedbackDateBounds(filter: FeedbackDateFilter, now = new Date()) {
  if (filter.from && filter.to) {
    return {
      start: new Date(`${filter.from}T00:00:00.000Z`),
      end: new Date(Date.parse(`${filter.to}T00:00:00.000Z`) + 86_400_000),
    }
  }
  if (filter.days) {
    return { start: new Date(now.getTime() - filter.days * 86_400_000), end: now }
  }
  return undefined
}
