import { computed, onMounted, onScopeDispose, ref, watch } from 'vue'
import { authClient } from '../../../../auth/app/auth-client'
import type { PostingRestriction } from '../../../shared/review/moderation-contracts'
import { useRequestScope } from '../../composables/useRequestScope'

/** Private account state is cleared immediately when the signed-in account changes. */
export function useParticipationRestriction() {
  const session = authClient.useSession()
  const owner = computed(() => session.value.data?.user.id ?? null)
  const restriction = ref<PostingRestriction | null>(null)
  const scope = useRequestScope()
  let expiryTimer: ReturnType<typeof setTimeout> | undefined

  function scheduleExpiry() {
    clearTimeout(expiryTimer)
    const value = restriction.value
    if (value?.kind !== 'timeout' || !value.expiresAt) return
    const remaining = new Date(value.expiresAt).getTime() - Date.now()
    if (remaining <= 0) {
      restriction.value = null
      return
    }
    expiryTimer = setTimeout(scheduleExpiry, Math.min(remaining, 2_147_483_647))
  }

  async function refresh() {
    const current = scope.startRequest()
    const id = owner.value
    if (!id) return
    try {
      const result = await $fetch<{ restriction: PostingRestriction | null }>(
        '/api/feedback/participation',
      )
      if (current() && owner.value === id) {
        restriction.value = result.restriction
        scheduleExpiry()
      }
    } catch {
      // Write endpoints remain authoritative if this optional explanation cannot load.
    }
  }

  function refreshVisible() {
    if (document.visibilityState === 'visible') void refresh()
  }

  watch(
    owner,
    () => {
      scope.startRequest()
      clearTimeout(expiryTimer)
      restriction.value = null
      void refresh()
    },
    { immediate: true },
  )
  onMounted(() => {
    window.addEventListener('focus', refreshVisible)
    document.addEventListener('visibilitychange', refreshVisible)
  })
  onScopeDispose(() => {
    clearTimeout(expiryTimer)
    window.removeEventListener('focus', refreshVisible)
    document.removeEventListener('visibilitychange', refreshVisible)
  })

  const explanation = computed(() =>
    !restriction.value
      ? ''
      : restriction.value.kind === 'ban'
        ? 'Your account is banned from contributing. You can still read and follow feedback.'
        : `Your account is timed out until ${new Date(restriction.value.expiresAt!).toLocaleString()}. You can still read and follow feedback.`,
  )
  return { restriction, explanation }
}
