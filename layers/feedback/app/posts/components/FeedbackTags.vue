<script setup lang="ts">
import type { FeedbackTag } from '../../../shared/posts/contracts'
import Badge from '../../../../ui/app/components/Badge.vue'

defineProps<{ tags: FeedbackTag[] }>()
</script>

<template>
  <ul v-if="tags.length" class="tags" aria-label="Related topics">
    <li v-for="tag in tags" :key="tag.id">
      <Badge shape="pill" :icon="tag.icon">{{ tag.name }}</Badge>
    </li>
  </ul>
</template>

<style scoped>
.tags {
  display: flex;
  flex-wrap: wrap;
  list-style: none;
  gap: 6px;
  padding: 0;
  margin: 8px 0;
}
</style>
