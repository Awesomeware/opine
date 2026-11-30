<script setup lang="ts">
import Button from './Button.vue'

withDefaults(defineProps<{ count: number; disabled?: boolean }>(), { disabled: false })

defineEmits<{ clear: [] }>()
</script>

<template>
  <div class="selection-toolbar" role="group" aria-label="Selection actions">
    <span class="selection-toolbar-count" role="status">{{ count }} selected</span>
    <div v-if="$slots.actions" class="selection-toolbar-actions"><slot name="actions" /></div>
    <Button variant="quiet" :disabled="disabled || count === 0" @click="$emit('clear')">
      Clear selection
    </Button>
  </div>
</template>

<style scoped>
.selection-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
  min-height: 40px;
}
.selection-toolbar-count {
  font-size: 0.875rem;
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}
.selection-toolbar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
  flex: 1;
}
</style>
