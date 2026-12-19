import type { ModerationResult } from '../../../shared/review/moderation-contracts'
import { getComment } from '../api/comment-edits'
import { ref, computed, watch, onMounted } from 'vue'
import { getDiscussion } from '../api/discussion'
import { feedbackFailure } from '../../api/errors'
import { useRequestScope } from '../../composables/useRequestScope'
import type { FeedbackComment, FeedbackDiscussionPage } from '../../../shared/discussion/contracts'
import {
  contributionTypes,
  isContributionType,
  type ContributionType,
} from '../../../shared/discussion/contribution-types'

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
  const target = ref<FeedbackComment | null>(null)
  const nextCursor = ref<string | null>(null)
  const loaded = ref(false)
  const loading = ref(false)
  const error = ref('')
  const participation = ref<FeedbackDiscussionPage['participation'] | null>(null)
  const filter = computed(() =>
    route.query.contribution === 'discussion' ? 'discussion' : undefined,
  )
  const selectedTypes = computed<ContributionType[]>(() => {
    if (typeof route.query.types === 'string') {
      const selected = route.query.types.split(',')
      return contributionTypes.filter((type) => selected.includes(type))
    }
    return isContributionType(route.query.contribution)
      ? [route.query.contribution]
      : [...contributionTypes]
  })
  const selectionKey = computed(() => selectedTypes.value.join(','))
  let pendingTypes: ContributionType[] | null = null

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
        selected === 'discussion' ? undefined : selectedTypes.value,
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
      if (isDiscussion !== (filter.value === 'discussion')) {
        await navigateTo(
          {
            query: {
              ...route.query,
              contribution: isDiscussion ? 'discussion' : undefined,
              types: selectionKey.value,
            },
          },
          { replace: true },
        )
      }
      if (current()) target.value = response.comment
    } catch (failure) {
      if (current()) {
        // A failed refresh must not erase a confirmed save; only absence disproves it.
        if (feedbackFailure(failure).status === 404) target.value = null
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
      (target.value.type === 'discussion') === (filter.value === 'discussion') &&
      !comments.value.some((comment) => comment.id === target.value?.id)
    ) {
      result.unshift({ kind: 'comment', comment: target.value })
    }
    return result
  })

  function applyModeration(result: ModerationResult) {
    // Confirmed archival must remain applied even if refresh fails or an older read finishes late.
    commentsScope.startRequest()
    targetScope.startRequest()
    loading.value = false
    const id = result.deletedCommentId
    if (result.hidden.comments > 0) {
      entries.value = []
      target.value = null
      participation.value = null
      nextCursor.value = null
    } else if (id) {
      entries.value = entries.value.filter(
        (entry) => entry.kind !== 'comment' || entry.comment.id !== id,
      )
      if (target.value?.id === id) target.value = null
      if (participation.value?.ownOpinion?.id === id) {
        participation.value = {
          ...participation.value,
          ownOpinion: null,
          hasArchivedOpinion: true,
          canOpine: false,
        }
      }
    }
  }

  function applySavedComment(comment: FeedbackComment) {
    // Invalidate reads started before the confirmed save without resetting pagination or filters.
    commentsScope.startRequest()
    targetScope.startRequest()
    loading.value = false
    entries.value = entries.value.flatMap((entry) => {
      if (entry.kind !== 'comment' || entry.comment.id !== comment.id) return [entry]
      if (
        filter.value === 'discussion'
          ? comment.type !== 'discussion'
          : comment.type === 'discussion' || !selectedTypes.value.includes(comment.type)
      )
        return []
      return [{ kind: 'comment' as const, comment }]
    })
    if (target.value?.id === comment.id) target.value = comment
    if (participation.value?.ownOpinion?.id === comment.id) participation.value.ownOpinion = comment
  }

  async function selectFilter(value?: 'discussion') {
    await navigateTo({
      query: { ...route.query, contribution: value, types: selectionKey.value, comment: undefined },
    })
  }

  async function toggleType(type: ContributionType) {
    // Native inputs can change again before the previous route navigation commits.
    const currentTypes = pendingTypes ?? selectedTypes.value
    const selected = currentTypes.includes(type)
      ? currentTypes.filter((value) => value !== type)
      : contributionTypes.filter((value) => value === type || currentTypes.includes(value))
    pendingTypes = selected
    try {
      await navigateTo({
        query: {
          ...route.query,
          contribution: undefined,
          types: selected.join(','),
          comment: undefined,
        },
      })
    } finally {
      // A superseded navigation must not clear a newer input's pending selection.
      if (pendingTypes === selected) pendingTypes = null
    }
  }

  watch([filter, selectionKey], () => {
    entries.value = []
    nextCursor.value = null
    loaded.value = false
    void loadComments()
  })

  // Only permalink changes resolve the target; filters keep the loaded target.
  watch(() => route.query.comment, loadTarget, { immediate: true })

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
    target,
    nextCursor,
    loaded,
    loading,
    error,
    targetError,
    filter,
    selectedTypes,
    toggleType,
    visibleEntries,
    loadComments,
    loadTarget,
    retryComments,
    selectFilter,
    applySavedComment,
    applyModeration,
  }
}
