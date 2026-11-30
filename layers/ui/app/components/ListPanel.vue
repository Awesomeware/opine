<script setup lang="ts">
import { ref, useId } from 'vue'

withDefaults(
  defineProps<{
    title: string
    description?: string
    headingLevel?: 2 | 3 | 4
    loading?: boolean
    empty?: boolean
  }>(),
  { description: undefined, headingLevel: 2, loading: false, empty: false },
)

const titleId = useId()
const panel = ref<HTMLElement | null>(null)

defineExpose({ focus: () => panel.value?.focus() })
</script>

<template>
  <section
    ref="panel"
    tabindex="-1"
    class="list-panel"
    :aria-labelledby="titleId"
    :aria-busy="loading || undefined"
  >
    <header class="list-panel-header">
      <component :is="`h${headingLevel}`" :id="titleId" class="list-panel-title">
        {{ title }}
      </component>
      <p v-if="description" class="list-panel-description">{{ description }}</p>
    </header>
    <div v-if="$slots.toolbar" class="list-panel-toolbar"><slot name="toolbar" /></div>
    <p v-if="loading" class="list-panel-message" role="status">
      <slot name="loading">Loading…</slot>
    </p>
    <div v-else-if="empty" class="list-panel-message">
      <slot name="empty">No items to show.</slot>
    </div>
    <ul v-if="!empty" class="list-panel-rows" role="list">
      <slot />
    </ul>
    <footer v-if="$slots.footer" class="list-panel-footer"><slot name="footer" /></footer>
  </section>
</template>

<style scoped>
.list-panel {
  min-width: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
}
.list-panel-header,
.list-panel-toolbar,
.list-panel-footer,
.list-panel-message {
  padding: var(--space-3) var(--space-4);
}
.list-panel-title {
  margin: 0;
  font-family: var(--font-body);
  font-size: 1rem;
  font-weight: var(--font-weight-semibold);
}
.list-panel-description {
  margin: var(--space-1) 0 0;
  color: var(--color-text-muted);
  font-size: 0.875rem;
}
.list-panel-toolbar,
.list-panel-footer {
  border-top: 1px solid var(--color-border);
}
.list-panel-message {
  margin: 0;
  color: var(--color-text-muted);
}
.list-panel-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
