import type { AnalyticsFilters, FeedbackAnalytics } from '../../../shared/analytics/contracts'

export function getFeedbackAnalytics(filters: AnalyticsFilters) {
  return $fetch<FeedbackAnalytics>('/api/feedback/analytics', { query: filters, retry: 0 })
}
