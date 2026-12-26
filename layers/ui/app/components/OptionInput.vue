<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    options: string[]
    multiple?: boolean
    limit?: number
    disabled?: boolean
    error?: string
  }>(),
  { multiple: false, limit: 5 },
)
const model = defineModel<string[]>({ required: true })
const emit = defineEmits<{ pending: [value: boolean]; invalid: [value: boolean] }>()

const id = useId()
const input = ref<HTMLInputElement | null>(null)
const list = ref<HTMLUListElement | null>(null)
const anchor = ref<HTMLDivElement | null>(null)
const above = ref(false)
const popupHeight = ref(240)
const query = ref('')
const open = ref(false)
const active = ref(-1)
const composing = ref(false)
const queryError = ref('')
const announcement = ref('')
const normalize = (value: string) => value.trim().toLowerCase()
const options = computed(() => {
  const unique = new Map<string, string>()
  for (const option of props.options) {
    const key = normalize(option)
    if (key && !unique.has(key)) {
      unique.set(key, option.trim())
    }
  }
  return [...unique.values()]
})
const maximum = computed(() => (props.multiple ? props.limit : 1))
const filtered = computed(() =>
  options.value.filter((option) => normalize(option).includes(normalize(query.value))),
)
const unavailable = (value: string) =>
  !options.value.some((option) => normalize(option) === normalize(value))
const selectionError = computed(() => {
  if (model.value.some(unavailable)) {
    return 'Remove or replace unavailable selections.'
  }
  if (model.value.length > maximum.value) {
    return `Choose at most ${maximum.value} ${maximum.value === 1 ? 'option' : 'options'}.`
  }
  if (new Set(model.value.map(normalize)).size !== model.value.length) {
    return 'Remove repeated selections.'
  }
  return ''
})
const message = computed(() => props.error || selectionError.value || queryError.value)
const expanded = computed(() => open.value && !props.disabled)
const activeId = computed(() =>
  expanded.value && active.value >= 0 ? `${id}-option-${active.value}` : undefined,
)

watch(query, (value) => emit('pending', value.length > 0), { immediate: true, flush: 'sync' })
watch(selectionError, (value) => emit('invalid', Boolean(value)), {
  immediate: true,
  flush: 'sync',
})
watch(filtered, () => {
  active.value = -1
})
watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) {
      open.value = false
    }
  },
)
watch(expanded, (visible, _, cleanup) => {
  if (!visible) {
    return
  }
  void nextTick().then(() => {
    if (expanded.value) {
      positionOptions()
    }
  })
  window.addEventListener('resize', positionOptions)
  window.addEventListener('scroll', positionOptions, true)
  cleanup(() => {
    window.removeEventListener('resize', positionOptions)
    window.removeEventListener('scroll', positionOptions, true)
  })
})
watch(active, async () => {
  await nextTick()
  list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' })
})

function positionOptions() {
  const bounds = anchor.value?.getBoundingClientRect()
  if (!bounds) {
    return
  }
  const below = window.innerHeight - bounds.bottom - 12
  const availableAbove = bounds.top - 12
  above.value = below < 160 && availableAbove > below
  popupHeight.value = Math.max(48, Math.min(240, above.value ? availableAbove : below))
}
function change(event: Event) {
  if (props.disabled) {
    return
  }
  query.value = (event.target as HTMLInputElement).value
  queryError.value = ''
  active.value = -1
  open.value = true
}
function show() {
  if (!props.disabled) {
    open.value = true
  }
}
function select(option: string) {
  if (props.disabled || composing.value) {
    return
  }
  const alreadySelected = model.value.some((value) => normalize(value) === normalize(option))
  if (props.multiple && !alreadySelected && model.value.length >= maximum.value) {
    queryError.value = `Choose at most ${maximum.value} options. Remove a selection first.`
    return
  }
  if (!alreadySelected || !props.multiple) {
    model.value = props.multiple ? [...model.value, option] : [option]
  }
  announcement.value = alreadySelected ? `${option} is already selected.` : `${option} selected.`
  query.value = ''
  queryError.value = ''
  open.value = false
  active.value = -1
}
function commitExact() {
  if (!query.value || props.disabled || composing.value) {
    return
  }
  const exact = options.value.find((option) => normalize(option) === normalize(query.value))
  if (exact) {
    select(exact)
  } else {
    queryError.value = 'Select an available option or clear the text.'
  }
}
function blur() {
  commitExact()
  open.value = false
}
async function remove(index: number) {
  if (props.disabled) {
    return
  }
  announcement.value = `${model.value[index]} removed.`
  model.value = model.value.filter((_, position) => position !== index)
  queryError.value = ''
  await nextTick()
  input.value?.focus()
}
function keydown(event: KeyboardEvent) {
  if (props.disabled || composing.value || event.isComposing || event.keyCode === 229) {
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    const option = expanded.value ? filtered.value[Math.max(active.value, 0)] : undefined
    if (option) {
      select(option)
    } else {
      commitExact()
    }
  } else if (event.key === 'Tab') {
    commitExact()
    open.value = false
  } else if (event.key === 'Escape') {
    if (expanded.value) {
      event.preventDefault()
      event.stopPropagation()
    }
    open.value = false
    active.value = -1
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    open.value = true
    const count = filtered.value.length
    if (count) {
      active.value =
        event.key === 'ArrowDown'
          ? (active.value + 1) % count
          : active.value < 0
            ? count - 1
            : (active.value - 1 + count) % count
    }
  } else if (event.key === 'Backspace' && !query.value && model.value.length) {
    event.preventDefault()
    void remove(model.value.length - 1)
  }
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="option-input">
    <label :for="id">{{ label }}</label>
    <div ref="anchor" class="input-area">
      <div class="control" :class="{ 'control--disabled': disabled, 'control--invalid': message }">
        <span v-for="(value, index) in model" :key="index" class="chip">
          <span>
            {{ value }}
            <span v-if="unavailable(value)">(unavailable)</span>
          </span>
          <button
            type="button"
            :aria-label="`Remove ${value}`"
            :disabled="disabled"
            @pointerdown.prevent
            @click="remove(index)"
          >
            <span aria-hidden="true">×</span>
          </button>
        </span>
        <input
          :id="id"
          ref="input"
          :value="query"
          role="combobox"
          aria-autocomplete="list"
          aria-haspopup="listbox"
          :aria-expanded="expanded"
          :aria-controls="`${id}-options`"
          :aria-activedescendant="activeId"
          :aria-invalid="Boolean(message)"
          :aria-describedby="`${id}-help${message ? ` ${id}-error` : ''}`"
          :disabled="disabled"
          autocomplete="off"
          @input="change"
          @focus="show"
          @blur="blur"
          @keydown="keydown"
          @compositionstart="composing = true"
          @compositionend="composing = false"
        />
      </div>
      <ul
        v-if="expanded"
        :id="`${id}-options`"
        ref="list"
        role="listbox"
        :aria-label="`${label} options`"
        :aria-multiselectable="multiple || undefined"
        class="options"
        :class="{ 'options--above': above }"
        :style="{ maxHeight: `${popupHeight}px` }"
      >
        <li
          v-for="(option, index) in filtered"
          :id="`${id}-option-${index}`"
          :key="option"
          role="option"
          :aria-selected="model.some((value) => normalize(value) === normalize(option))"
          :class="{ active: active === index }"
          @pointerdown.prevent
          @click="select(option)"
        >
          {{ option }}
          <span
            v-if="model.some((value) => normalize(value) === normalize(option))"
            class="selected"
          >
            Selected
          </span>
        </li>
        <li v-if="!filtered.length" role="presentation" class="empty">No matching options.</li>
      </ul>
    </div>
    <p :id="`${id}-help`" class="field-help">
      {{ multiple ? `Choose up to ${limit} options.` : 'Choose one option.' }}
      Type to search, then press Enter or select an option. Clear unfinished text before saving.
    </p>
    <p v-if="message" :id="`${id}-error`" class="field-error">{{ message }}</p>
    <span class="sr-only" role="status">{{ announcement }}</span>
  </div>
</template>

<style scoped>
.option-input {
  min-width: 0;
}
label {
  display: block;
  font-weight: var(--font-weight-bold);
  margin-bottom: var(--space-2);
}
.input-area {
  position: relative;
}
.control {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2);
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius-control);
  background: var(--color-control);
}
.control:focus-within {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}
.control--invalid {
  border-color: var(--color-error-border);
}
.control--disabled {
  opacity: 0.65;
}
.control input {
  flex: 1 1 8rem;
  min-width: 0;
  width: 100%;
  padding: var(--space-1);
  border: 0;
  background: transparent;
  outline: none;
  box-shadow: none;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  max-width: 100%;
  padding-left: var(--space-2);
  background: var(--color-selected-background);
  border-radius: var(--radius-control);
  overflow-wrap: anywhere;
}
.chip button {
  flex-shrink: 0;
  padding: var(--space-1) var(--space-2);
  min-width: 28px;
  min-height: 28px;
  border: 0;
  background: transparent;
  color: var(--color-text);
  border-radius: var(--radius-control);
}
.chip button:hover:not(:disabled) {
  background: var(--color-control-hover);
}
.options {
  position: absolute;
  z-index: 10;
  top: 100%;
  left: 0;
  right: 0;
  list-style: none;
  padding: var(--space-1);
  margin: var(--space-2) 0 0;
  max-height: 15rem;
  overflow-y: auto;
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius-control);
  background: var(--color-control);
}
.options--above {
  top: auto;
  bottom: 100%;
  margin: 0 0 var(--space-2);
}
.options li {
  padding: var(--space-2);
  overflow-wrap: anywhere;
}
.options [role='option'] {
  cursor: pointer;
}
.options [role='option']:hover,
.options .active {
  background: var(--color-selected-background);
}
.selected {
  margin-left: var(--space-2);
  color: var(--color-text-muted);
  font-size: 0.875rem;
}
.empty {
  color: var(--color-text-muted);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
