import { onMounted, ref } from 'vue'
import type { FeedbackReview, ReviewLabel } from '../../../shared/review/private-contracts'
import { getPostReview, updatePostReview } from '../api/review'
import { feedbackFailure, feedbackWriteError } from '../../api/errors'
import { useRequestScope } from '../../composables/useRequestScope'

/** Mount only for a manager, keyed by account/post. Labels change only through explicit manager actions. */
export function usePostReview(postPublicId: string) {
  const review = ref<FeedbackReview | null>(null)
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  const message = ref('')
  const denied = ref(false)
  const scope = useRequestScope()

  function fail(failure: unknown) {
    const status = feedbackFailure(failure).status
    if (status === 401 || status === 403) {
      review.value = null
      denied.value = true
    }
    error.value = feedbackWriteError(failure)
  }

  async function load() {
    if (loading.value || saving.value || denied.value) return
    const current = scope.startRequest()
    loading.value = true
    error.value = ''
    try {
      const result = await getPostReview(postPublicId)
      if (current()) review.value = result
    } catch (failure) {
      if (current()) fail(failure)
    } finally {
      if (current()) loading.value = false
    }
  }

  async function setLabel(label: ReviewLabel | null) {
    if (!review.value || loading.value || saving.value || denied.value) return
    saving.value = true
    error.value = ''
    message.value = ''
    try {
      const result = await updatePostReview(postPublicId, label)
      if (!scope.isActive()) return
      review.value = result
      message.value = 'Internal label saved. No public update was sent.'
    } catch (failure) {
      if (scope.isActive()) fail(failure)
    } finally {
      if (scope.isActive()) saving.value = false
    }
  }

  onMounted(load)
  return { review, loading, saving, error, message, denied, load, setLabel }
}
