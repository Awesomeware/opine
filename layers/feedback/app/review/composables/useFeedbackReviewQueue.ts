import { filterValues } from '../../utils/filter-values'
import {
  getReviewQueue,
  updateReviewLabels,
  updatePostReview,
  type ReviewPost,
  type ReviewFilters,
} from '../api/review'
import { getTags } from '../../posts/api/tags'
import type { FeedbackTag } from '../../../shared/posts/contracts'
import {
  reviewQueues,
  reviewSorts,
  type ReviewQueue,
  type ReviewSort,
  type ReviewLabel,
} from '../../../shared/review/private-contracts'
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure, feedbackWriteError } from '../../api/errors'

/**
 * Queue and tag reads have separate lifetimes: an unavailable catalog must remain visible and retryable.
 * Create within setup so disposal prevents late requests from updating local state.
 */
export function useFeedbackReviewQueue() {
  const route = useRoute()
  const applied = computed<ReviewFilters>(() => ({
    topics: filterValues(route.query.topics),
    intents: filterValues(route.query.intents),
    q: typeof route.query.q === 'string' ? route.query.q : '',
    queue: reviewQueues.includes(route.query.queue as ReviewQueue)
      ? (route.query.queue as ReviewQueue)
      : 'all',
    sort: reviewSorts.includes(route.query.sort as ReviewSort)
      ? (route.query.sort as ReviewSort)
      : 'oldest',
  }))
  const filters = reactive({
    ...applied.value,
    topics: [...applied.value.topics],
    intents: [...applied.value.intents],
  })
  const posts = ref<ReviewPost[]>([])
  const cursor = ref<string | null>(null)
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref('')
  const scope = useRequestScope()
  const selected = ref<string[]>([])
  const saving = ref(false)
  const writeError = ref('')
  const message = ref('')
  let reloadAfterSave = false

  const tags = ref<FeedbackTag[]>([])
  const tagsError = ref('')
  const tagsLoading = ref(false)
  const tagsScope = useRequestScope()

  async function load(more = false) {
    if (saving.value || (more && loading.value)) {
      return
    }

    const isCurrent = scope.startRequest()
    loading.value = true
    error.value = ''

    if (!more) {
      posts.value = []
      selected.value = []
      cursor.value = null
      loaded.value = false
    }

    try {
      const result = await getReviewQueue(
        applied.value,
        more ? (cursor.value ?? undefined) : undefined,
      )
      if (!isCurrent()) {
        return
      }

      posts.value = more ? [...posts.value, ...result.posts] : result.posts
      cursor.value = result.nextCursor
      loaded.value = true
    } catch (failure) {
      if (isCurrent()) {
        const { status } = feedbackFailure(failure)

        if ([401, 403].includes(status ?? 0)) {
          posts.value = []
          cursor.value = null
        }
        error.value =
          status === 403
            ? 'Only community managers can use the review queue.'
            : status === 401
              ? 'Your session expired. Sign in again to review feedback.'
              : 'Unable to load the review queue. Please retry.'
      }
    } finally {
      if (isCurrent()) {
        loading.value = false
      }
    }
  }

  async function apply() {
    if (saving.value) return
    await navigateTo({
      query: {
        topics: filters.topics.join(',') || undefined,
        intents: filters.intents.join(',') || undefined,
        q: filters.q.trim() || undefined,
        queue: filters.queue,
        sort: filters.sort,
      },
    })
  }

  watch(applied, (value) => {
    Object.assign(filters, value, { topics: [...value.topics], intents: [...value.intents] })
    if (saving.value) reloadAfterSave = true
    else void load()
  })

  function selectAll(checked: boolean) {
    selected.value = checked ? posts.value.slice(0, 100).map((post) => post.publicId) : []
  }

  function updateRows(ids: string[], label: ReviewLabel | null) {
    posts.value = posts.value.flatMap((post) => {
      if (!ids.includes(post.publicId)) return [post]
      if (applied.value.queue !== 'all' && applied.value.queue !== (label ?? 'unlabelled'))
        return []
      return [{ ...post, label }]
    })
    selected.value = selected.value.filter((id) => !ids.includes(id))
  }

  async function setLabel(postPublicId: string, label: ReviewLabel | null) {
    if (saving.value || loading.value) return
    saving.value = true
    writeError.value = ''
    message.value = ''
    try {
      const result = await updatePostReview(postPublicId, label)
      if (!scope.isActive()) return
      updateRows([postPublicId], result.label)
      message.value = 'Review state saved.'
    } catch (failure) {
      if (scope.isActive()) handleWriteFailure(failure)
    } finally {
      if (scope.isActive()) {
        saving.value = false
        if (reloadAfterSave) {
          reloadAfterSave = false
          void load()
        }
      }
    }
  }

  function handleWriteFailure(failure: unknown) {
    if ([401, 403].includes(feedbackFailure(failure).status ?? 0)) {
      posts.value = []
      selected.value = []
      cursor.value = null
    }
    writeError.value = feedbackWriteError(failure)
  }

  async function applyLabels(label: ReviewLabel | null) {
    if (saving.value || loading.value || !selected.value.length || selected.value.length > 100)
      return
    const ids = [...selected.value]
    saving.value = true
    writeError.value = ''
    message.value = ''
    try {
      const result = await updateReviewLabels(ids, label)
      if (!scope.isActive()) return
      updateRows(ids, label)
      message.value = `${result.updated} review states updated.`
    } catch (failure) {
      if (scope.isActive()) handleWriteFailure(failure)
    } finally {
      if (scope.isActive()) {
        saving.value = false
        if (reloadAfterSave) {
          reloadAfterSave = false
          void load()
        }
      }
    }
  }

  async function loadTags() {
    const isCurrent = tagsScope.startRequest()
    tagsLoading.value = true
    tagsError.value = ''

    try {
      const result = await getTags()
      if (isCurrent()) {
        tags.value = result.tags
      }
    } catch {
      if (isCurrent()) {
        tagsError.value = 'Unable to load topics.'
      }
    } finally {
      if (isCurrent()) {
        tagsLoading.value = false
      }
    }
  }

  onMounted(() => {
    void load()
    void loadTags()
  })

  return {
    selected,
    saving,
    writeError,
    message,
    selectAll,
    setLabel,
    applyLabels,
    filters,
    applied,
    posts,
    tags,
    tagsError,
    tagsLoading,
    loadTags,
    cursor,
    loading,
    loaded,
    error,
    load,
    apply,
  }
}
