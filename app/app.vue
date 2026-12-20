<script setup lang="ts">
import Notice from '../layers/ui/app/components/Notice.vue'
import FeedbackNavigation from '../layers/feedback/app/components/FeedbackNavigation.vue'
import AuthControls from '../layers/auth/app/components/AuthControls.vue'
import { useCommunity } from './composables/useCommunity'

const { data: community, error: communityError, refresh: refreshCommunity } = useCommunity()
const route = useRoute()

// Page navigation starts at the new content; query filters keep their current focus.
watch(
  () => route.path,
  async () => {
    await nextTick()
    document.getElementById('main-content')?.focus({ preventScroll: true })
  },
  { flush: 'post' },
)
</script>

<template>
  <div class="site-shell">
    <a class="skip-link" href="#main-content">Skip to content</a>
    <NuxtRouteAnnouncer />
    <header class="site-header">
      <div class="identity">
        <NuxtLink class="brand" to="/feedback" aria-label="Opine home">
          <Brand />
        </NuxtLink>
        <span v-if="community" class="community-name">{{ community.name }}</span>
      </div>
      <FeedbackNavigation />
      <div class="header-controls">
        <AppearanceControl />
        <AuthControls />
      </div>
    </header>
    <NuxtPage />
    <footer class="site-footer">
      <span>Help shape the game with your feedback.</span>
      <nav aria-label="Community">
        <NuxtLink to="/rules">Community rules</NuxtLink>
        <a v-if="community?.url" :href="community.url">Visit {{ community.name }}</a>
      </nav>
      <p v-if="community?.footerDisclaimer" class="footer-disclaimer">
        {{ community.footerDisclaimer }}
      </p>
      <Notice v-if="communityError" role="alert">
        Unable to load community settings.
        <Button variant="quiet" @click="refreshCommunity()">Retry community settings</Button>
      </Notice>
    </footer>
  </div>
</template>

<style scoped>
.site-shell {
  min-height: 100vh;
}
.site-header {
  display: flex;
  align-items: center;
  gap: 40px;
  max-width: 1440px;
  min-height: 76px;
  margin: auto;
  padding: 0 28px;
  border-bottom: 1px solid var(--color-border);
}
.header-controls {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  flex-wrap: wrap;
  margin-left: auto;
  min-width: 0;
}
.brand {
  display: inline-flex;
  flex-shrink: 0;
  text-decoration: none;
}
.identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  max-width: 240px;
  padding: 12px 0;
}
.community-name {
  color: var(--color-text-muted);
  font-size: 0.75rem;
  overflow-wrap: anywhere;
}
.site-footer {
  max-width: 1384px;
  margin: 0 auto;
  text-align: center;
  color: var(--color-text-muted);
  font-size: 0.8rem;
  padding: 24px;
  border-top: 1px solid var(--color-border);
}
.site-footer nav {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px 24px;
  margin-top: 12px;
  overflow-wrap: anywhere;
}
.footer-disclaimer {
  max-width: 80ch;
  margin: 16px auto 0;
}
.skip-link {
  position: absolute;
  left: 16px;
  top: -80px;
  background: var(--color-accent);
  color: var(--color-on-action);
  padding: 12px;
  z-index: 10;
}
.skip-link:focus {
  top: 12px;
}
@media (max-width: 760px) {
  .site-header {
    flex-wrap: wrap;
    gap: 12px 20px;
    padding: 12px 20px 0;
  }
  .header-controls {
    gap: 8px;
    flex: 1 1 220px;
  }
  .site-header :deep(nav) {
    order: 3;
    flex-basis: 100%;
  }
}
</style>
