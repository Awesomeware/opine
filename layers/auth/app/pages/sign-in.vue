<script setup lang="ts">
import Notice from '../../../ui/app/components/Notice.vue'

const route = useRoute()

useHead({ title: 'Sign in · Opine' })
</script>

<template>
  <main id="main-content" class="content-column" tabindex="-1">
    <h1>Sign in</h1>
    <Notice v-if="route.query.error" role="alert">
      Sign-in was cancelled or could not be completed. Please try again.
    </Notice>
    <p>Use Sign in with Discord above to continue. You can retry if sign-in was interrupted.</p>
    <NuxtLink to="/">Return home</NuxtLink>
  </main>
</template>
