<script setup lang="ts">
import { hasVisited } from '../utils/visit'

await navigateTo(import.meta.client && hasVisited() ? '/feedback' : '/about', { replace: true })
</script>

<template>
  <main id="main-content" tabindex="-1"><NuxtLink to="/feedback">Explore feedback</NuxtLink></main>
</template>
