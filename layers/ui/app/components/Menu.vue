<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, useId } from 'vue'
import IconButton from './IconButton.vue'
import Icon from './Icon.vue'
import { menuContext } from './menu/context'

withDefaults(defineProps<{ label?: string }>(), { label: 'Actions' })

const id = useId()
const opened = ref(false)
const popup = ref<HTMLElement | null>(null)
const trigger = ref<HTMLElement | null>(null)
const position = ref({ left: '0px', top: '0px', maxHeight: 'calc(100dvh - 16px)' })
const triggerProps = computed(() => ({
  id: `${id}-trigger`,
  'aria-haspopup': 'menu' as const,
  'aria-expanded': opened.value,
  'aria-controls': opened.value ? `${id}-menu` : undefined,
  onClick: toggle,
  onKeydown: triggerKeydown,
}))

function items() {
  return Array.from(popup.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
}

function place() {
  if (!opened.value || !trigger.value || !popup.value) return

  const anchor = trigger.value.getBoundingClientRect()
  const menu = popup.value.getBoundingClientRect()
  const margin = 8
  const gap = 4
  const below = window.innerHeight - anchor.bottom - margin - gap
  const above = anchor.top - margin - gap
  const upwards = menu.height > below && above > below
  const available = Math.max(0, upwards ? above : below)
  const left = Math.max(
    margin,
    Math.min(anchor.right - menu.width, window.innerWidth - menu.width - margin),
  )
  const top = upwards ? anchor.top - gap - Math.min(menu.height, available) : anchor.bottom + gap
  position.value = {
    left: `${left}px`,
    top: `${Math.max(margin, top)}px`,
    maxHeight: `${available}px`,
  }
}

function close(restoreFocus = true) {
  opened.value = false
  if (restoreFocus && trigger.value?.isConnected) trigger.value.focus()
}

// Restore focus before emitting selection so the caller may deliberately move it elsewhere.
provide(menuContext, { close: () => close() })

async function open(event: Event, last = false) {
  trigger.value = event.currentTarget as HTMLElement
  opened.value = true
  await nextTick()
  if (!opened.value || !popup.value) return
  place()
  const choices = items()
  const target = last ? choices.at(-1) : choices[0]
  target?.focus()
  if (!choices.length) popup.value.focus()
}

function toggle(event: MouseEvent) {
  if (opened.value) close()
  else void open(event)
}

function triggerKeydown(event: KeyboardEvent) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  void open(event, event.key === 'ArrowUp')
}

function menuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
    return
  }
  if (event.key === 'Tab') {
    // Move the browser's normal Tab starting point back to the trigger before dismissing.
    close()
    return
  }
  const choices = items()
  if (!choices.length) return
  const index = choices.indexOf(document.activeElement as HTMLButtonElement)
  let next: HTMLButtonElement | undefined
  if (event.key === 'ArrowDown') next = choices[(index + 1) % choices.length]
  if (event.key === 'ArrowUp') next = choices[(index - 1 + choices.length) % choices.length]
  if (event.key === 'Home') next = choices[0]
  if (event.key === 'End') next = choices.at(-1)
  if (
    event.key.length === 1 &&
    event.key !== ' ' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  ) {
    const following = [...choices.slice(index + 1), ...choices.slice(0, index + 1)]
    next = following.find((item) =>
      item.textContent?.trim().toLocaleLowerCase().startsWith(event.key.toLocaleLowerCase()),
    )
  }
  if (next) {
    event.preventDefault()
    next.focus()
  }
}

function dismissOutside(event: Event) {
  if (!opened.value || !(event.target instanceof Node)) return
  if (!popup.value?.contains(event.target) && !trigger.value?.contains(event.target)) {
    const lostFocus =
      document.activeElement === document.body || popup.value?.contains(document.activeElement)
    close(event.type === 'click' && Boolean(lostFocus))
  }
}

onMounted(() => {
  document.addEventListener('click', dismissOutside)
  document.addEventListener('focusin', dismissOutside)
  window.addEventListener('resize', place)
  window.addEventListener('scroll', place, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', dismissOutside)
  document.removeEventListener('focusin', dismissOutside)
  window.removeEventListener('resize', place)
  window.removeEventListener('scroll', place, true)
})
</script>

<template>
  <slot name="trigger" :props="triggerProps">
    <IconButton v-bind="triggerProps" :label="label"><Icon name="ellipsis" /></IconButton>
  </slot>
  <Teleport to="body">
    <div
      v-if="opened"
      :id="`${id}-menu`"
      ref="popup"
      class="action-menu"
      role="menu"
      tabindex="-1"
      :aria-labelledby="`${id}-trigger`"
      :style="position"
      @keydown="menuKeydown"
    >
      <slot />
    </div>
  </Teleport>
</template>

<style scoped>
.action-menu {
  position: fixed;
  z-index: 100;
  min-width: min(200px, calc(100vw - 16px));
  max-width: calc(100vw - 16px);
  overflow: auto;
  padding: var(--space-1);
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius-panel);
  color: var(--color-text);
  background: var(--color-surface);
  box-shadow: 0 8px 24px #0005;
}
</style>
