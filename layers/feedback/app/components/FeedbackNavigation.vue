<script setup lang="ts">
import { useFeedbackNavigation } from '../composables/useFeedbackNavigation'

const route = useRoute()
const { data: community } = useCommunity()
const { owner, manager, administrator } = useFeedbackNavigation()
</script>
<template>
  <nav aria-label="Main">
    <NuxtLink to="/about">About</NuxtLink>
    <NuxtLink
      to="/feedback"
      :class="{
        active:
          route.path === '/feedback' ||
          (route.path.startsWith('/feedback/') &&
            ![
              '/feedback/notifications',
              '/feedback/review',
              '/feedback/dashboard',
              '/feedback/moderation',
            ].includes(route.path)),
      }"
    >
      Community feedback
    </NuxtLink>
    <NuxtLink v-if="owner" to="/feedback/notifications">Notifications</NuxtLink>
    <NuxtLink v-if="manager" to="/feedback/review">Review queue</NuxtLink>
    <NuxtLink v-if="manager" to="/feedback/moderation">Moderation</NuxtLink>
    <NuxtLink
      v-if="community?.statisticsPublic || manager || administrator"
      to="/feedback/dashboard"
    >
      Statistics
    </NuxtLink>
  </nav>
</template>
<style scoped>
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-self: stretch;
}
a {
  display: inline-flex;
  align-items: center;
  min-height: 48px;
  padding: 14px 0 11px;
  border-bottom: 3px solid transparent;
  color: var(--color-text);
  text-decoration: none;
  font-size: 0.85rem;
}
a:hover {
  color: var(--color-accent);
}
a.active,
a.router-link-exact-active {
  border-bottom-color: var(--color-accent);
  font-weight: var(--font-weight-bold);
}
</style>
