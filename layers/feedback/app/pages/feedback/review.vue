<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import FeedbackReviewQueue from '../../review/components/FeedbackReviewQueue.vue'
import { authClient } from '../../../../auth/app/auth-client'
import { useFeedbackNavigation } from '../../composables/useFeedbackNavigation'

const session = authClient.useSession()
const { owner, manager, loading, error, retry } = useFeedbackNavigation()

useHead({ title: 'Review queue · Opine' })
</script>

<template>
  <main id="main-content" tabindex="-1" class="content-column">
    <h1>Review queue</h1>
    <p v-if="session.isPending || loading">Checking your session…</p>
    <Notice v-else-if="error" as="div" role="alert">
      {{ error }}
      <Button @click="retry">Retry access check</Button>
    </Notice>
    <FeedbackReviewQueue v-else-if="owner && manager" :key="owner" />
    <p v-else>Sign in with a community-manager account to review feedback.</p>
  </main>
</template>

<style scoped>
h1 {
  margin: 0 0 10px;
  font-size: clamp(1.7rem, 3vw, 2.15rem);
}
</style>
