<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, useId } from 'vue'
import Button from './Button.vue'

const props = defineProps<{
  label: string
  options: { value: string; label: string }[]
  emptyLabel: string
  clearLabel: string
  help: string
  inline?: boolean
  disabled?: boolean
}>()
const model = defineModel<string[]>({ required: true })
const id = useId()
const disclosure = ref<HTMLDetailsElement | null>(null)
const summary = ref<HTMLElement | null>(null)
const selection = computed(() =>
  model.value.length ? `${model.value.length} selected` : props.emptyLabel,
)
const unknownValues = computed(() =>
  model.value.filter((value) => !props.options.some((option) => option.value === value)),
)

function close() {
  if (disclosure.value?.open) {
    disclosure.value.open = false
    summary.value?.focus()
  }
}
function clear() {
  // Inline clear actions disappear when empty; keep keyboard focus in the group.
  if (props.inline) {
    disclosure.value?.querySelector('input')?.focus()
  }
  model.value = []
  close()
}

function removeUnknown(value: string) {
  model.value = model.value.filter((selected) => selected !== value)
  close()
}

function dismissOutside(event: Event) {
  if (
    disclosure.value?.open &&
    event.target instanceof Node &&
    !disclosure.value.contains(event.target)
  ) {
    disclosure.value.open = false
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', dismissOutside)
  document.addEventListener('focusin', dismissOutside)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', dismissOutside)
  document.removeEventListener('focusin', dismissOutside)
})
</script>

<template>
  <div class="multi-select-filter" :class="{ 'multi-select-filter--inline': inline }">
    <span v-if="!inline" :id="`${id}-label`" class="filter-label">{{ label }}</span>
    <component :is="inline ? 'div' : 'details'" ref="disclosure" @keydown.esc.prevent.stop="close">
      <summary v-if="!inline" ref="summary" :aria-label="`${label}: ${selection}`">
        <span>{{ selection }}</span>
      </summary>
      <!-- Keep label pointer focus inside until native activation focuses its checkbox. -->
      <div class="filter-options" tabindex="-1">
        <fieldset :aria-describedby="`${id}-help`">
          <legend>{{ label }}</legend>
          <p :id="`${id}-help`" class="field-help">{{ help }}</p>
          <div class="choices">
            <label v-for="option in options" :key="option.value">
              <input v-model="model" type="checkbox" :value="option.value" :disabled="disabled" />
              {{ option.label }}
            </label>
            <label v-for="value in unknownValues" :key="value">
              <input
                type="checkbox"
                :checked="true"
                :value="value"
                @change="removeUnknown(value)"
              />
              Unavailable option (remove)
            </label>
          </div>
          <p v-if="!options.length && !unknownValues.length" class="field-help">
            No options available.
          </p>
        </fieldset>
        <Button v-if="!inline || model.length" :disabled="!model.length" @click="clear">
          {{ clearLabel }}
        </Button>
      </div>
    </component>
  </div>
</template>

<style scoped>
.multi-select-filter {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}
.filter-label {
  display: block;
  font-weight: var(--font-weight-semibold);
  font-size: 0.95rem;
  margin-bottom: 0;
}
details {
  position: relative;
}
summary {
  min-height: 46px;
  padding: 11px 12px;
  border: 1px solid var(--color-control-border);
  border-radius: 5px;
  background: var(--color-control);
  cursor: pointer;
}
summary span {
  margin-left: 6px;
}
.filter-options {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 2;
  width: max(100%, 240px);
  max-width: calc(100vw - 64px);
  padding: 16px;
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  box-shadow: 0 8px 24px #0005;
}
.multi-select-filter--inline .filter-options {
  position: static;
  width: auto;
  max-width: none;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
}
.multi-select-filter--inline .choices {
  max-height: 200px;
  gap: 0;
  margin-top: 8px;
  scrollbar-gutter: stable;
  border-block: 1px solid var(--color-border);
}
.multi-select-filter--inline .choices label {
  padding: 4px 0;
}
.multi-select-filter--inline .field-help {
  margin: 0;
}
.multi-select-filter--inline fieldset {
  margin-bottom: 0;
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0 0 12px;
  min-width: 0;
}
legend {
  font-weight: var(--font-weight-semibold);
  margin-bottom: 4px;
}
.choices {
  display: grid;
  gap: 4px;
  max-height: 240px;
  overflow-y: auto;
  margin: 12px 0 0;
  padding: 4px;
}
.choices label {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  font-size: 0.95rem;
  font-weight: var(--font-weight-normal);
  overflow-wrap: anywhere;
  cursor: pointer;
}
input {
  flex-shrink: 0;
}
</style>
