<script setup lang="ts">
withDefaults(defineProps<{ selected?: boolean }>(), { selected: false })
</script>

<template>
  <li class="list-row" :class="{ 'list-row-selected': selected }">
    <div v-if="$slots.selection" class="list-row-selection"><slot name="selection" /></div>
    <div class="list-row-content">
      <div class="list-row-primary">
        <div class="list-row-title"><slot name="title" /></div>
        <div v-if="$slots.badges" class="list-row-badges"><slot name="badges" /></div>
      </div>
      <div v-if="$slots.metadata" class="list-row-metadata"><slot name="metadata" /></div>
    </div>
    <div v-if="$slots.actions" class="list-row-actions"><slot name="actions" /></div>
  </li>
</template>

<style scoped>
.list-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-4);
  border-top: 1px solid var(--color-border);
}
.list-row-selected {
  background: var(--color-selected-background);
}
.list-row-selection,
.list-row-actions {
  display: flex;
  align-items: center;
  min-height: 36px;
  flex: 0 0 auto;
}
.list-row-content {
  min-width: 0;
  flex: 1;
}
.list-row-primary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-3);
  min-height: 28px;
}
.list-row-title {
  min-width: 0;
  flex: 0 1 auto;
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;
}
.list-row-badges,
.list-row-metadata {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-2);
}
.list-row-metadata {
  color: var(--color-text-muted);
  font-size: 0.8125rem;
  overflow-wrap: anywhere;
}
@media (max-width: 480px) {
  .list-row {
    gap: var(--space-2);
    padding-inline: var(--space-3);
  }
  .list-row-primary {
    padding-block: var(--space-1);
  }
}
</style>
