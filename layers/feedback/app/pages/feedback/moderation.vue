<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import FeedbackModerationWorkspace from '../../review/components/FeedbackModerationWorkspace.vue'
import { useFeedbackNavigation } from '../../composables/useFeedbackNavigation'

const { owner, manager, loading, error, retry } = useFeedbackNavigation()
useHead({ title: 'Moderation · Opine' })
</script>

<template>
  <main id="main-content" tabindex="-1" class="content-column moderation-page">
    <h1>Moderation</h1>
    <p v-if="loading" role="status">Checking access…</p>
    <Notice v-else-if="error" role="alert">
      {{ error }}
      <Button @click="retry">Retry</Button>
    </Notice>
    <FeedbackModerationWorkspace v-else-if="owner && manager" :key="owner" />
    <p v-else>Sign in with a community-manager account to moderate feedback.</p>
  </main>
</template>

<style scoped>
.moderation-page {
  max-width: 80rem;
}
</style>
