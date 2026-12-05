import { computed, reactive, ref } from 'vue'
import type { FeedbackPost } from '../../../shared/posts/contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure, feedbackWriteError } from '../../api/errors'
import { startDiscordSignIn } from '../../../../auth/app/api/session'
import { postEditInput, type PostForm } from '../utils/post-editor-input'
import { editPost } from '../api/posts'
import { getTags } from '../api/tags'

/** Owns one mounted account/resource edit. Remount on identity changes; closing the form discards unsaved input. */
export function usePostEditor(owner: string, post: FeedbackPost) {
  const endpoint = `/api/feedback/posts/${post.publicId}`
  const scope = useRequestScope()
  const route = useRoute()

  const form = reactive<PostForm>({
    title: post.title,
    description: post.description,
    desiredImprovement: post.desiredImprovement ?? '',
    classification: {
      ...post.classification,
      relatedTopicIds: [...post.classification.relatedTopicIds],
      details: Object.fromEntries(
        Object.entries(post.classification.details).map(([key, value]) => [
          key,
          Array.isArray(value) ? [...value] : value,
        ]),
      ),
    },
  })

  const baselineTags = ref(post.tags)
  const {
    data: tagData,
    pending: tagsPending,
    error: tagsError,
    refresh: refreshTags,
  } = useAsyncData(`editor-tags.${owner}.${post.publicId}`, getTags)
  const availableTags = computed(() => {
    const tags = [...(tagData.value?.tags ?? [])]
    for (const tag of baselineTags.value) {
      if (!tags.some((value) => value.id === tag.id)) {
        tags.push(tag)
      }
    }

    return tags
  })

  const saving = ref(false)
  const busy = saving
  const message = ref('')
  const fieldErrors = ref<Record<string, string>>({})
  const expired = ref(false)

  async function signIn() {
    const error = await startDiscordSignIn(route.fullPath)
    if (scope.isActive() && error) {
      message.value = error
    }
  }

  async function save() {
    if (busy.value) {
      return false
    }

    message.value = ''
    fieldErrors.value = {}

    const parsed = postEditInput(form)
    if (!parsed.success) {
      fieldErrors.value = parsed.fieldErrors
      message.value = 'Please check the highlighted fields.'
      return false
    }

    saving.value = true

    try {
      const result = await editPost(post.publicId, parsed.data)
      if (!scope.isActive()) {
        return false
      }

      return result.post
    } catch (error) {
      if (!scope.isActive()) {
        return false
      }

      const failure = feedbackFailure(error)

      fieldErrors.value = failure.fieldErrors

      if (failure.status === 400 || failure.status === 409) {
        await refreshTags()
        if (!scope.isActive()) {
          return false
        }
        if (!Object.keys(fieldErrors.value).length) {
          fieldErrors.value.classification =
            'Review your classification. The topic catalog may have changed; choose an available topic for new assignments.'
        }
      }

      message.value = Object.keys(fieldErrors.value).length
        ? 'Please check the highlighted fields.'
        : feedbackWriteError(error)
      expired.value = failure.status === 401
      return false
    } finally {
      if (scope.isActive()) {
        saving.value = false
      }
    }
  }

  return {
    endpoint,
    form,
    busy,
    saving,
    message,
    fieldErrors,
    expired,
    signIn,
    save,
    baselineTags,
    availableTags,
    tagsPending,
    tagsError,
    refreshTags,
  }
}
