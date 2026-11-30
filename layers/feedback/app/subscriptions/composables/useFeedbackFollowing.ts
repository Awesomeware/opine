import { feedbackWriteError } from '../../api/errors'
import { ref } from 'vue'
import { changeFollowing } from '../api/following'
import { useRequestScope } from '../../composables/useRequestScope'

/** Confirmed writes update controls immediately; uncertain writes must reconcile before another toggle. */
export function useFeedbackFollowing(
  props: { owner: string | null; postPublicId: string },
  refresh: () => Promise<boolean>,
  confirm: (following: boolean) => void,
) {
  const busy = ref(false)
  const uncertain = ref(false)
  const message = ref('')
  const scope = useRequestScope()

  async function reconcile() {
    if (busy.value) return
    busy.value = true
    const success = await refresh()
    if (scope.isActive()) {
      uncertain.value = !success
      busy.value = false
    }
  }

  async function follow(payload: { following: boolean }) {
    if (busy.value || uncertain.value || !props.owner) return
    busy.value = true
    message.value = ''
    try {
      await changeFollowing(props.postPublicId, payload)
      if (!scope.isActive()) return
      confirm(payload.following)
    } catch (failure) {
      if (!scope.isActive()) return
      message.value = feedbackWriteError(failure)
      uncertain.value = true
      const success = await refresh()
      if (scope.isActive()) uncertain.value = !success
    } finally {
      if (scope.isActive()) busy.value = false
    }
  }

  return { busy, uncertain, message, follow, reconcile }
}
