<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import FeedbackDashboardContainer from '../../analytics/FeedbackDashboardContainer.vue'
import { authClient } from '../../../../auth/app/auth-client'
import { useFeedbackNavigation } from '../../composables/useFeedbackNavigation'

const session = authClient.useSession()
const { owner, manager, administrator, loading, error, retry } = useFeedbackNavigation()

useHead({ title: 'Feedback dashboard · Opine' })
</script>

<template>
  <main id="main-content" tabindex="-1" class="content-column dashboard-page">
    <p v-if="session.isPending || loading">Checking your session…</p>
    <Notice v-else-if="error" as="div" role="alert">
      {{ error }}
      <Button @click="retry">Retry access check</Button>
    </Notice>
    <FeedbackDashboardContainer v-else-if="owner && (manager || administrator)" :key="owner" />
    <template v-else>
      <h1>Feedback dashboard</h1>
      <p>Sign in with a community-manager or administrator account to explore feedback trends.</p>
    </template>
  </main>
</template>

<style scoped>
.dashboard-page {
  max-width: 1220px;
}
</style>
