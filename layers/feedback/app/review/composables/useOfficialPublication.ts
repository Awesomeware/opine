import { ref, reactive, onMounted } from 'vue'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure, feedbackWriteError } from '../../api/errors'
import { getOutcome, publishResponse } from '../api/outcomes'
import type { FeedbackOutcome, OfficialResponse } from '../../../shared/review/contracts'
import { validateOfficialResponseInput } from '../../../shared/review/input'

/** Public outcome and append-only publication, scoped to one mounted account/post. */
export function useOfficialPublication(
  props: { postPublicId: string; owner: string | null },
  published: (response?: OfficialResponse) => void,
) {
  const route = useRoute()
  const outcome = ref<FeedbackOutcome | null>(null)
  const error = ref('')
  const busy = ref(false)
  const message = ref('')
  const bodyError = ref('')
  const form = reactive({ body: '' })
  const scope = useRequestScope()
  const outcomeScope = useRequestScope()

  async function load() {
    const current = outcomeScope.startRequest()
    try {
      const result = await getOutcome(props.postPublicId)
      if (!current()) return false
      outcome.value = result
      error.value = ''
      return true
    } catch {
      if (current()) error.value = 'Unable to load the official response and follow state.'
      return false
    }
  }

  function confirmFollowing(following: boolean) {
    outcomeScope.startRequest()
    if (outcome.value) outcome.value = { ...outcome.value, following }
  }

  async function publish() {
    if (busy.value || !props.owner || !outcome.value?.canRespond) return
    bodyError.value = ''
    const parsed = validateOfficialResponseInput({ body: form.body.trim() })
    if (!parsed.success) {
      bodyError.value = parsed.fieldErrors.body ?? ''
      message.value = 'Please check the highlighted fields.'
      return
    }
    busy.value = true
    message.value = ''
    try {
      const result = await publishResponse(props.postPublicId, parsed.data)
      if (!scope.isActive()) return
      form.body = ''
      await load()
      if (!scope.isActive()) return
      await navigateTo({
        path: `/feedback/${props.postPublicId}`,
        query: { ...route.query, response: result.publicId, comment: undefined },
      })
      if (!scope.isActive()) return
      const response = outcome.value?.latestResponse
      published(response?.publicId === result.publicId ? response : undefined)
    } catch (failure) {
      if (!scope.isActive()) return
      const status = feedbackFailure(failure).status
      if ((status === 401 || status === 403) && outcome.value) {
        outcome.value = { ...outcome.value, canRespond: false, canModerate: false }
        form.body = ''
      }
      message.value = feedbackWriteError(failure)
    } finally {
      if (scope.isActive()) busy.value = false
    }
  }

  onMounted(load)
  return { outcome, error, busy, message, bodyError, form, load, publish, confirmFollowing }
}
