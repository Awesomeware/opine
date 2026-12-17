<script setup lang="ts">
defineProps<{ sidebar?: boolean }>()

const emit = defineEmits<{ submit: [event: SubmitEvent] }>()
</script>

<template>
  <form
    class="filter-toolbar"
    :class="{ 'filter-toolbar--sidebar': sidebar }"
    @submit.prevent="emit('submit', $event)"
  >
    <div class="filter-toolbar-controls">
      <slot />
      <div v-if="$slots.actions" class="filter-toolbar-actions">
        <slot name="actions" />
      </div>
    </div>
    <div v-if="$slots.help" class="filter-toolbar-help">
      <slot name="help" />
    </div>
  </form>
</template>

<style scoped>
.filter-toolbar {
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
}
.filter-toolbar-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 16px;
}
.filter-toolbar--sidebar .filter-toolbar-controls {
  align-items: start;
}
:slotted(.field) {
  flex: 1 1 160px;
  min-width: 0;
}
:slotted(.field--wide) {
  flex: 2 1 240px;
}
.filter-toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  min-height: 46px;
  --ui-button-min-height: 46px;
}
.filter-toolbar-help {
  margin-top: 12px;
  color: var(--color-text-muted);
  font-size: 0.85rem;
}
@media (min-width: 1100px) {
  .filter-toolbar--sidebar .filter-toolbar-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}
@media (max-width: 650px) {
  :slotted(.field--wide) {
    flex-basis: 100%;
  }
}
</style>
