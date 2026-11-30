<script setup lang="ts">
import Badge from '../../../../ui/app/components/Badge.vue'

defineProps<{ postPublicId: string; responsePublicId: string }>()
</script>

<template>
  <a :href="`/feedback/${postPublicId}?response=${responsePublicId}`" class="response-indicator">
    <Badge tone="complete">
      <span aria-hidden="true">↳</span>
      Official response
    </Badge>
  </a>
</template>

<style scoped>
.response-indicator {
  text-decoration: none;
}
.response-indicator:hover {
  text-decoration: underline;
}
</style>
