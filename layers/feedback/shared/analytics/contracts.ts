import type { FeedbackIntent } from '../posts/classification.ts'
import type { FeedbackPostSummary } from '../posts/contracts.ts'

export { subjectTypes } from './subject-config.ts'
export type SubjectType = string
export type AnalyticsFilters = {
  days: 7 | 30
  from?: string
  to?: string
  topicId?: string
  period: 'week' | 'month'
  chart?: 'bugs' | 'feedback'
  subjectType?: SubjectType
  subject?: string
  q?: string
  intent?: FeedbackIntent
  bucket?: string
  page: number
}
export type AnalyticsSubject = {
  type: SubjectType
  key: string
  name: string
  posts: number
  bugs: number
}
export type AnalyticsBucket = {
  start: string
  end: string
  label: string
  count: number
  partial: boolean
}
export type FeedbackAnalytics = {
  range: { start: string; end: string }
  totals: { posts: number; bugs: number; named: number }
  subjects: AnalyticsSubject[]
  topics: { topicId: string; posts: number }[]
  buckets: AnalyticsBucket[]
  results: { posts: FeedbackPostSummary[]; total: number; page: number; pageSize: number }
}
export const defaultAnalyticsFilters: AnalyticsFilters = { days: 30, period: 'week', page: 1 }
