<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ text: string }>()
const snippet = computed(() =>
  props.text
    .replace(/\r\n?/g, '\n')
    .replace(/\n(?:[\t ]*\n)+/g, '\n')
    .trim(),
)
</script>

<template>
  <p class="snippet-presentation">{{ snippet }}</p>
</template>

<style scoped>
.snippet-presentation {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  white-space: pre-line;
  overflow-wrap: anywhere;
  margin: 0;
}
</style>
