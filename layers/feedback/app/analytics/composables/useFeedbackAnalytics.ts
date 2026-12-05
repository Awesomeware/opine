import { computed, onMounted, ref, watch } from 'vue'
import { getFeedbackAnalytics } from '../api/analytics'
import {
  defaultAnalyticsFilters,
  type AnalyticsFilters,
  type FeedbackAnalytics,
} from '../../../shared/analytics/contracts'
import { validateAnalyticsInput } from '../../../shared/analytics/input'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure } from '../../api/errors'

export function useFeedbackAnalytics() {
  const route = useRoute()
  const parsed = computed(() => validateAnalyticsInput(route.query))
  const filters = computed(() =>
    parsed.value.success ? parsed.value.data : { ...defaultAnalyticsFilters },
  )
  const data = ref<FeedbackAnalytics | null>(null)
  const loading = ref(false)
  const error = ref('')
  const scope = useRequestScope()

  async function load() {
    const isCurrent = scope.startRequest()
    error.value = ''
    if (!parsed.value.success) {
      data.value = null
      loading.value = false
      error.value =
        'These dashboard filters are invalid or the selected period has expired. Clear filters to continue.'
      return
    }
    loading.value = true
    try {
      const result = await getFeedbackAnalytics(parsed.value.data)
      if (isCurrent()) data.value = result
    } catch (failure) {
      if (!isCurrent()) return
      const { status } = feedbackFailure(failure)
      if (status === 401 || status === 403) data.value = null
      error.value =
        status === 401 || status === 403
          ? 'Dashboard access requires a current community-manager or administrator session.'
          : status === 400
            ? 'These dashboard filters are invalid or the selected period has expired. Clear filters to continue.'
            : 'Unable to load the dashboard. Please retry.'
    } finally {
      if (isCurrent()) loading.value = false
    }
  }

  async function change(next: AnalyticsFilters) {
    await navigateTo({ path: '/feedback/dashboard', query: { ...next } })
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
