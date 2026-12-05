<script setup lang="ts">
import FeedbackTagManagement from '../../posts/components/FeedbackTagManagement.vue'
import { authClient } from '../../../../auth/app/auth-client'

const session = authClient.useSession()
const owner = computed(() => session.value.data?.user.id ?? null)

useHead({ title: 'Manage topics · Opine' })
</script>

<template>
  <main id="main-content" tabindex="-1" class="content-column">
    <h1>Manage topics</h1>
    <p v-if="session.isPending" role="status">Checking your session…</p>
    <FeedbackTagManagement v-else-if="owner" :key="owner" :owner="owner" />
    <p v-else>Sign in with an administrator account to manage topics.</p>
  </main>
</template>
