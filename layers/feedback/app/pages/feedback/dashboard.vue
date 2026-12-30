<script setup lang="ts">
import { authClient } from '../../../../auth/app/auth-client'
import { useFeedbackNavigation } from '../../composables/useFeedbackNavigation'
import FeedbackDashboardContainer from '../../analytics/FeedbackDashboardContainer.vue'

const { data: community, error: communityError, refresh: refreshCommunity } = useCommunity()
const session = authClient.useSession()
const { owner, manager, administrator, loading, error, retry } = useFeedbackNavigation()

useHead({ title: 'Statistics · Opine' })
</script>

<template>
  <main id="main-content" tabindex="-1" class="content-column dashboard-page">
    <Notice v-if="communityError" role="alert">
      Unable to load site settings.
      <Button @click="refreshCommunity()">Retry site settings</Button>
    </Notice>
    <p v-else-if="!community">Loading site settings…</p>
    <FeedbackDashboardContainer v-else-if="community.statisticsPublic" />
    <p v-else-if="session.isPending || loading">Checking your session…</p>
    <Notice v-else-if="error" role="alert">
      {{ error }}
      <Button @click="retry">Retry access check</Button>
    </Notice>
    <FeedbackDashboardContainer v-else-if="owner && (manager || administrator)" :key="owner" />
    <template v-else>
      <h1>Statistics</h1>
      <p>Sign in with a community-manager or administrator account to explore feedback trends.</p>
    </template>
  </main>
</template>

<style scoped>
.dashboard-page {
  max-width: 1220px;
}
</style>
