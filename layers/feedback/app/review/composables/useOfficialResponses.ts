import { computed, onMounted, ref, watch } from 'vue'
import type { OfficialResponse } from '../../../shared/review/contracts'
import { getDiscussion, getLinkedResponse } from '../../discussion/api/discussion'
import { useRequestScope } from '../../composables/useRequestScope'

/** Response pagination and permalinks stay independent of community filters. */
export function useOfficialResponses(postPublicId: string) {
  const route = useRoute()
  const listScope = useRequestScope()
  const targetScope = useRequestScope()
  const responses = ref<OfficialResponse[]>([])
  const target = ref<OfficialResponse | null>(null)
  const nextCursor = ref<string | null>(null)
  const loaded = ref(false)
  const loading = ref(false)
  const error = ref('')
  const targetError = ref('')
  const visibleResponses = computed(() => {
    if (target.value && !responses.value.some((response) => response.id === target.value?.id)) {
      return [target.value, ...responses.value]
    }
    return responses.value
  })

  async function load(more = false) {
    if (more && loading.value) return
    const current = listScope.startRequest()
    loading.value = true
    if (!more) loaded.value = false
    error.value = ''
    try {
      const page = await getDiscussion(
        postPublicId,
        'team',
        more ? (nextCursor.value ?? undefined) : undefined,
      )
      if (!current()) return
      const result = page.entries.flatMap((entry) =>
        entry.kind === 'response' ? [entry.response] : [],
      )
      responses.value = more ? [...responses.value, ...result] : result
      nextCursor.value = page.nextCursor
      loaded.value = true
    } catch {
      if (current()) error.value = 'Unable to load official responses. Please retry.'
    } finally {
      if (current()) loading.value = false
    }
  }

  async function loadTarget() {
    const current = targetScope.startRequest()
    targetError.value = ''
    const id = route.query.response
    if (target.value?.publicId !== id) target.value = null
    if (typeof id !== 'string') return
    try {
      const result = await getLinkedResponse(postPublicId, id)
      if (current()) target.value = result.response
    } catch {
      if (current()) targetError.value = 'The linked official response could not be loaded.'
    }
  }

  async function refresh(publishedResponse?: OfficialResponse) {
    // Keep confirmed publication visible if either independent refresh fails.
    if (publishedResponse) {
      targetScope.startRequest()
      target.value = publishedResponse
    }
    await Promise.all([load(), loadTarget()])
  }

  watch(() => route.query.response, loadTarget, { immediate: true })
  onMounted(() => load())
  return {
    responses,
    target,
    visibleResponses,
    nextCursor,
    loaded,
    loading,
    error,
    targetError,
    load,
    refresh,
  }
}
