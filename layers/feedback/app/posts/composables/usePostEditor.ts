import { reactive, ref } from 'vue'
import type { FeedbackPost } from '../../../shared/posts/contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure, feedbackWriteError } from '../../api/errors'
import { startDiscordSignIn } from '../../../../auth/app/api/session'
import { postEditInput, type PostForm } from '../utils/post-editor-input'
import { editPost } from '../api/posts'

/** Owns one mounted account/resource edit. Remount on identity changes; closing the form discards unsaved input. */
export function usePostEditor(owner: string, post: FeedbackPost) {
  const endpoint = `/api/feedback/posts/${post.publicId}`
  const scope = useRequestScope()
  const route = useRoute()

  const form = reactive<PostForm>({
    title: post.title,
    description: post.description,
    classification: {
      ...post.classification,
      details: Object.fromEntries(
        Object.entries(post.classification.details).map(([key, value]) => [
          key,
          Array.isArray(value) ? [...value] : value,
        ]),
      ),
    },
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
  }
}
