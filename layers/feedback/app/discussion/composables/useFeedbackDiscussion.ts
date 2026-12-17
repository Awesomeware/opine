import { getComment } from '../api/comment-edits'
import { ref, computed, watch, onMounted } from 'vue'
import { getDiscussion, getLinkedResponse } from '../api/discussion'
import { useRequestScope } from '../../composables/useRequestScope'
import type { FeedbackComment, FeedbackDiscussionPage } from '../../../shared/discussion/contracts'
import type { OfficialResponse } from '../../../shared/review/contracts'
import { isCommentType, type CommentType } from '../../../shared/discussion/contribution-types'

/** Separate request streams prevent filter changes from invalidating permalink resolution. */
export function useFeedbackDiscussion(postPublicId: string) {
  const route = useRoute()
  const commentsScope = useRequestScope()
  const targetScope = useRequestScope()
  const targetError = ref('')
  type Entry = FeedbackDiscussionPage['entries'][number]
  const entries = ref<Entry[]>([])
  const comments = computed(() =>
    entries.value.flatMap((entry) => (entry.kind === 'comment' ? [entry.comment] : [])),
  )
  const targetResponse = ref<OfficialResponse | null>(null)
  const target = ref<FeedbackComment | null>(null)
  const nextCursor = ref<string | null>(null)
  const loaded = ref(false)
  const loading = ref(false)
  const error = ref('')
  const participation = ref<FeedbackDiscussionPage['participation'] | null>(null)
  const filter = computed(() =>
    isCommentType(route.query.contribution) || route.query.contribution === 'team'
      ? route.query.contribution
      : undefined,
  )

  async function loadComments(more = false) {
    if (more && loading.value) {
      return
    }
    const current = commentsScope.startRequest()
    const selected = filter.value
    loading.value = true
    if (!more) loaded.value = false
    error.value = ''

    try {
      const page = await getDiscussion(
        postPublicId,
        selected,
        more ? (nextCursor.value ?? undefined) : undefined,
      )
      if (!current()) {
        return
      }
      participation.value = page.participation
      entries.value = more ? [...entries.value, ...page.entries] : page.entries
      nextCursor.value = page.nextCursor
      loaded.value = true
    } catch {
      if (current()) {
        error.value = 'Unable to load comments. Please retry.'
      }
    } finally {
      if (current()) {
        loading.value = false
      }
    }
  }

  async function loadTarget() {
    const current = targetScope.startRequest()
    targetError.value = ''
    if (target.value?.publicId !== route.query.comment) target.value = null
    if (targetResponse.value?.publicId !== route.query.response) targetResponse.value = null
    const responseId = route.query.response
    if (typeof responseId === 'string') {
      try {
        const result = await getLinkedResponse(postPublicId, responseId)
        if (!current()) {
          return
        }
        if (filter.value !== 'team') {
          await navigateTo({ query: { ...route.query, contribution: 'team' } }, { replace: true })
        }
        if (current()) targetResponse.value = result.response
      } catch {
        if (current()) {
          targetError.value = 'The linked official response could not be loaded.'
        }
      }
      return
    }
    const id = route.query.comment
    if (typeof id !== 'string') {
      return
    }

    try {
      const response = await getComment(postPublicId, id)
      if (!current()) {
        return
      }
      const isDiscussion = response.comment.type === 'discussion'
      if (isDiscussion !== (filter.value === 'discussion') || filter.value === 'team') {
        await navigateTo(
          { query: { ...route.query, contribution: isDiscussion ? 'discussion' : undefined } },
          { replace: true },
        )
      }
      if (current()) target.value = response.comment
    } catch {
      if (current()) {
        targetError.value = 'The linked comment could not be loaded.'
      }
    }
  }

  async function retryComments() {
    await Promise.all([loadComments(), loadTarget()])
  }
  const visibleEntries = computed(() => {
    const result = [...entries.value]
    if (
      target.value &&
      filter.value !== 'team' &&
      (target.value.type === 'discussion') === (filter.value === 'discussion') &&
      !comments.value.some((comment) => comment.id === target.value?.id)
    ) {
      result.unshift({ kind: 'comment', comment: target.value })
    }
    if (
      filter.value === 'team' &&
      targetResponse.value &&
      !result.some(
        (entry) => entry.kind === 'response' && entry.response.id === targetResponse.value?.id,
      )
    ) {
      result.unshift({ kind: 'response', response: targetResponse.value })
    }
    return result
  })

  function applySavedComment(comment: FeedbackComment) {
    // Invalidate reads started before the confirmed save without resetting pagination or filters.
    commentsScope.startRequest()
    targetScope.startRequest()
    loading.value = false
    entries.value = entries.value.flatMap((entry) => {
      if (entry.kind !== 'comment' || entry.comment.id !== comment.id) return [entry]
      if (filter.value && filter.value !== comment.type) return []
      return [{ kind: 'comment' as const, comment }]
    })
    if (target.value?.id === comment.id) target.value = comment
    if (participation.value?.ownOpinion?.id === comment.id) participation.value.ownOpinion = comment
  }

  async function selectFilter(value?: CommentType | 'team') {
    await navigateTo({
      query: { ...route.query, contribution: value, comment: undefined, response: undefined },
    })
  }

  watch(filter, () => {
    entries.value = []
    nextCursor.value = null
    loaded.value = false
    void loadComments()
  })

  // Only permalink changes resolve the target; filters keep the loaded target.
  watch([() => route.query.comment, () => route.query.response], loadTarget, { immediate: true })

  onMounted(() => loadComments())

  function applyCreatedComment(comment: FeedbackComment) {
    commentsScope.startRequest()
    loading.value = false
    if (comment.type === 'discussion' && filter.value === 'discussion') {
      targetScope.startRequest()
      target.value = comment
    }
    if (comment.type !== 'discussion' && participation.value) {
      participation.value = { ...participation.value, canOpine: false, ownOpinion: comment }
      void loadComments()
    }
  }

  return {
    participation,
    applyCreatedComment,
    entries,
    comments,
    targetResponse,
    target,
    nextCursor,
    loaded,
    loading,
    error,
    targetError,
    filter,
    visibleEntries,
    loadComments,
    loadTarget,
    retryComments,
    selectFilter,
    applySavedComment,
  }
}
