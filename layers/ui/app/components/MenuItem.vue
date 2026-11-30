<script setup lang="ts">
import { inject } from 'vue'
import { menuContext } from './menu/context'

const props = defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ select: [] }>()
const menu = inject(menuContext)
if (!menu) throw new Error('MenuItem must be rendered inside Menu.')
const closeMenu = menu.close

function select() {
  if (props.disabled) return
  closeMenu()
  emit('select')
}
</script>

<template>
  <button
    type="button"
    class="menu-item"
    role="menuitem"
    tabindex="-1"
    :aria-disabled="disabled || undefined"
    @click="select"
  >
    <slot />
  </button>
</template>

<style scoped>
.menu-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  min-height: 36px;
  padding: 6px 12px;
  border: 0;
  border-radius: var(--radius-small);
  color: inherit;
  background: transparent;
  text-align: start;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.menu-item:hover,
.menu-item:focus-visible {
  background: var(--color-control-hover);
}
.menu-item[aria-disabled='true'] {
  color: var(--color-text-muted);
  cursor: default;
}
</style>
