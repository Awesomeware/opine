import { computed, onMounted, ref, watch } from 'vue'
import { getFeedbackAnalytics } from '../api/analytics'
import { type AnalyticsFilters, type FeedbackAnalytics } from '../../../shared/analytics/contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure } from '../../api/errors'

export function useFeedbackAnalytics() {
  const route = useRoute()
  // Statistics has display controls only. Old exploration links must not apply
  // invisible search, subject, date or result filters to these figures.
  const filters = computed<AnalyticsFilters>(() => ({
    days: 30,
    page: 1,
    period: route.query.period === 'week' ? 'week' : 'month',
    chart: route.query.chart === 'bugs' ? 'bugs' : 'feedback',
  }))
  const data = ref<FeedbackAnalytics | null>(null)
  const loading = ref(false)
  const error = ref('')
  const scope = useRequestScope()

  async function load() {
    const isCurrent = scope.startRequest()
    error.value = ''
    loading.value = true
    try {
      const result = await getFeedbackAnalytics(filters.value)
      if (isCurrent()) data.value = result
    } catch (failure) {
      if (!isCurrent()) return
      const { status } = feedbackFailure(failure)
      if (status === 401 || status === 403) data.value = null
      error.value =
        status === 401 || status === 403
          ? 'Statistics access requires a current community-manager or administrator session.'
          : status === 400
            ? 'Unable to load this statistics period. Please retry.'
            : 'Unable to load statistics. Please retry.'
    } finally {
      if (isCurrent()) loading.value = false
    }
  }

  async function change(next: AnalyticsFilters) {
    await navigateTo({
      path: '/feedback/dashboard',
      query: { period: next.period, chart: next.chart ?? 'feedback' },
    })
  }

  watch(
    () => route.fullPath,
    () => {
      // Never pair a new URL/filter label with a previous request's figures.
      data.value = null
      void load()
    },
  )
  onMounted(load)
  return { data, filters, loading, error, load, change }
}
