import { computed, ref, watch } from 'vue'
import { authClient } from '../../../auth/app/auth-client'
import { getAccess } from '../../../auth/app/api/access'
import { useRequestScope } from './useRequestScope'

/** Navigation hints follow the current account; server authorization remains authoritative. */
export function useFeedbackNavigation() {
  const session = authClient.useSession()
  const owner = computed(() => session.value.data?.user.id ?? null)
  const manager = ref(false)
  const administrator = ref(false)
  const loading = ref(false)
  const error = ref('')
  const scope = useRequestScope()

  async function retry() {
    const id = owner.value
    const isCurrent = scope.startRequest()
    manager.value = false
    administrator.value = false
    error.value = ''
    loading.value = !!id
    if (!id) return
    try {
      const access = await getAccess()
      if (isCurrent() && owner.value === id) {
        if (access.user?.id !== id) {
          error.value = 'Your session changed. Refresh the page to check access again.'
          return
        }
        manager.value = access.roles.includes('community-manager')
        administrator.value = access.roles.includes('administrator')
      }
    } catch {
      if (isCurrent()) error.value = 'Unable to check your access. Please retry.'
    } finally {
      if (isCurrent()) loading.value = false
    }
  }

  watch(owner, retry, { immediate: true })
  return { owner, manager, administrator, loading, error, retry }
}
