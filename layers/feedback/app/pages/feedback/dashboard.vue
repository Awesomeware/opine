<script setup lang="ts">
import FeedbackDashboardContainer from '../../analytics/FeedbackDashboardContainer.vue'

useHead({ title: 'Statistics · Opine' })
</script>

<template>
  <main id="main-content" tabindex="-1" class="content-column dashboard-page">
    <FeedbackDashboardContainer />
  </main>
</template>

<style scoped>
.dashboard-page {
  max-width: 1220px;
}
</style>
