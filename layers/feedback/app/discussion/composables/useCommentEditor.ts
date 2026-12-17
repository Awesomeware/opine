import { reactive, ref } from 'vue'
import type { FeedbackComment } from '../../../shared/discussion/contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure, feedbackWriteError } from '../../api/errors'
import { startDiscordSignIn } from '../../../../auth/app/api/session'
import { commentEditInput, type CommentForm } from '../utils/comment-editor-input'
import { editComment } from '../api/comment-edits'

/** Owns one mounted account/resource edit. Remount on identity changes; closing the form discards unsaved input. */
export function useCommentEditor(comment: FeedbackComment) {
  const endpoint = `/api/feedback/posts/${comment.postPublicId}/comments/${comment.publicId}`
  const scope = useRequestScope()
  const route = useRoute()

  const form = reactive<CommentForm>({
    body: comment.body,
    type: comment.type ?? '',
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

    const parsed = commentEditInput(form)
    if (!parsed.success) {
      fieldErrors.value = parsed.fieldErrors
      message.value = 'Please check the highlighted fields.'
      return false
    }

    saving.value = true

    try {
      const result = await editComment(comment.postPublicId, comment.publicId, parsed.data)
      if (!scope.isActive()) {
        return false
      }

      return result.comment
    } catch (error) {
      if (!scope.isActive()) {
        return false
      }

      const failure = feedbackFailure(error)

      fieldErrors.value = failure.fieldErrors

      message.value = Object.keys(fieldErrors.value).length
        ? 'Please check the highlighted fields.'
        : feedbackWriteError(error)
      if (failure.status === 429 && comment.type !== 'discussion') {
        message.value =
          'Opinions can be edited once every 10 minutes. Please wait before saving again.'
      }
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
