import { ref, reactive, onMounted } from 'vue'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure, feedbackWriteError } from '../../api/errors'
import { getOutcome, publishResponse } from '../api/outcomes'
import type { FeedbackOutcome } from '../../../shared/review/contracts'
import type { FeedbackReview } from '../../../shared/review/private-contracts'
import { getPostReview, updatePostReview } from '../api/review'
import { validateOfficialResponseInput } from '../../../shared/review/input'

/** Keeps publication fields and conflict review scoped to one mounted account/post. */
export function useOfficialPublication(
  props: { postPublicId: string; owner: string | null },
  published: () => void,
) {
  const outcome = ref<FeedbackOutcome | null>(null)
  const error = ref('')
  const busy = ref(false)
  const message = ref('')
  const bodyError = ref('')
  const conflict = ref(false)
  const latest = ref<FeedbackOutcome | null>(null)
  const reviewing = ref(false)
  const reviewError = ref('')

  const review = ref<FeedbackReview | null>(null)
  const privateError = ref('')
  const privateBusy = ref(false)
  const privateLoading = ref(false)
  const privateMessage = ref('')
  const latestReview = ref<FeedbackReview | null>(null)
  const form = reactive({ body: '', version: 0 })

  const scope = useRequestScope()

  const outcomeScope = useRequestScope()
  const reviewScope = useRequestScope()
  const privateScope = useRequestScope()

  function clearPrivateState() {
    privateScope.startRequest()
    reviewScope.startRequest()
    review.value = null
    latestReview.value = null
    latest.value = null
    form.version = 0
    form.body = ''
    privateMessage.value = ''
    privateError.value = ''
    privateLoading.value = false
    reviewing.value = false
    conflict.value = false
  }

  async function load() {
    const current = outcomeScope.startRequest()

    try {
      const result = await getOutcome(props.postPublicId)
      if (!current()) {
        return
      }
      outcome.value = result
      error.value = ''
      if (result.canModerate && props.owner && !review.value) {
        await loadReview()
      } else if (!result.canModerate) {
        clearPrivateState()
      }
    } catch {
      if (current()) {
        error.value = 'Unable to load the official response and follow state.'
      }
    }
  }

  async function publish() {
    if (
      busy.value ||
      privateBusy.value ||
      privateLoading.value ||
      conflict.value ||
      !props.owner ||
      !review.value
    ) {
      return
    }

    const payload = {
      body: form.body.trim(),
      version: form.version,
    }
    bodyError.value = ''
    const parsed = validateOfficialResponseInput(payload)
    if (!parsed.success) {
      bodyError.value = parsed.fieldErrors.body ?? ''
      message.value = 'Please check the highlighted fields.'
      return
    }

    busy.value = true
    message.value = ''

    try {
      const result = await publishResponse(props.postPublicId, parsed.data)
      if (!scope.isActive()) {
        return
      }

      form.body = ''
      form.version = result.version
      if (review.value) {
        review.value = { ...review.value, version: result.version }
      }
      await load()
      if (!scope.isActive()) {
        return
      }
      published()
      await navigateTo({
        path: `/feedback/${props.postPublicId}`,
        query: { response: result.publicId },
      })
    } catch (failure) {
      if (!scope.isActive()) {
        return
      }
      const status = feedbackFailure(failure).status
      if (status === 401 || status === 403) clearPrivateState()
      if (status === 409) {
        conflict.value = true
        message.value =
          'The team workflow changed. Your text remains in the form. Review the latest outcome before publishing.'
      } else {
        message.value = feedbackWriteError(failure)
      }
    } finally {
      if (scope.isActive()) {
        busy.value = false
      }
    }
  }

  async function loadLatest() {
    const current = reviewScope.startRequest()
    reviewing.value = true
    reviewError.value = ''

    try {
      // Read the version first: a response published afterwards must still cause a conflict.
      const privateResult = await getPostReview(props.postPublicId)
      const result = await getOutcome(props.postPublicId)
      if (current()) {
        latest.value = result
        latestReview.value = privateResult
      }
    } catch (failure) {
      if (current()) {
        const status = feedbackFailure(failure).status
        if (status === 401 || status === 403) {
          clearPrivateState()
        }
        reviewError.value = 'Unable to load the latest outcome. Please retry.'
      }
    } finally {
      if (current()) {
        reviewing.value = false
      }
    }
  }

  function acceptLatest() {
    if (!latest.value || !latestReview.value) {
      return
    }
    outcome.value = latest.value
    // Reviewing a conflict changes the baseline, never the author's text.
    form.version = latestReview.value.version
    review.value = latestReview.value
    latestReview.value = null
    latest.value = null
    conflict.value = false

    message.value = 'Latest outcome reviewed. Review your text before publishing.'
  }

  async function loadReview() {
    if (!props.owner || !outcome.value?.canModerate) return
    const current = privateScope.startRequest()
    privateLoading.value = true
    privateError.value = ''
    try {
      const result = await getPostReview(props.postPublicId)
      if (current()) {
        review.value = result
        if (form.version === 0) {
          form.version = result.version
        }
      }
    } catch (failure) {
      if (current()) {
        const status = feedbackFailure(failure).status
        if (status === 401 || status === 403) {
          clearPrivateState()
        } else {
          review.value = null
        }
        privateError.value = feedbackWriteError(failure)
      }
    } finally {
      if (current()) privateLoading.value = false
    }
  }

  async function markReviewed(reviewed: boolean) {
    if (!review.value || privateBusy.value || busy.value || privateLoading.value) return
    privateBusy.value = true
    privateError.value = ''
    privateMessage.value = ''
    try {
      const result = await updatePostReview(props.postPublicId, {
        version: review.value.version,
        latestCommentId: review.value.latestCommentId,
        reviewed,
      })
      if (!scope.isActive()) return
      privateScope.startRequest()
      review.value = result
      form.version = result.version
      privateMessage.value = reviewed
        ? 'Review recorded. No public update was sent.'
        : 'Returned to awaiting review.'
    } catch (failure) {
      if (!scope.isActive()) return
      const status = feedbackFailure(failure).status
      if (status === 401 || status === 403) {
        clearPrivateState()
      }
      privateError.value =
        status === 409
          ? 'The discussion or review changed. Reload review and read the latest contributions before marking it handled.'
          : feedbackWriteError(failure)
    } finally {
      if (scope.isActive()) privateBusy.value = false
    }
  }

  onMounted(load)

  return {
    outcome,
    review,
    privateError,
    privateBusy,
    privateLoading,
    privateMessage,
    loadReview,
    markReviewed,
    reviewing,
    reviewError,
    error,
    busy,
    message,
    bodyError,
    conflict,
    latest,
    form,
    load,
    publish,
    loadLatest,
    acceptLatest,
  }
}
