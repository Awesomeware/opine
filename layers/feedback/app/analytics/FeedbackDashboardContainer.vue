<script setup lang="ts">
import FeedbackDashboard from './components/FeedbackDashboard.vue'
import { useFeedbackAnalytics } from './composables/useFeedbackAnalytics'

const { data, filters, loading, error, load, change } = useFeedbackAnalytics()
</script>

<template>
  <FeedbackDashboard
    :data="data"
    :filters="filters"
    :loading="loading"
    :error="error"
    @change="change"
    @retry="load"
  >
    <template #post-link="{ post }">
      <NuxtLink class="post-title" :to="`/feedback/${post.publicId}`">{{ post.title }}</NuxtLink>
    </template>
  </FeedbackDashboard>
</template>
